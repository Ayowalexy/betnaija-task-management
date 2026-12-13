/**
 * MOCK two-step sign-in (authenticator app). Same calls, rules and error messages as the API
 * build's /auth/mfa endpoints (task-management-be mfa.service.ts), with real TOTP codes
 * (RFC 6238: SHA-1, 6 digits, 30 s step, ±1 step) checked in the browser with WebCrypto, so
 * any authenticator app works against it. State lives in memory, like the rest of main's mocks.
 */
import { create } from 'zustand';
import type { User } from '@/types/index';
import { useAuthStore } from '@/store/authStore';
import { useUserStore } from '@/store/userStore';
import { useSettingsStore } from '@/store/settingsStore';
import { recordAudit } from '@/store/auditStore';
import { mockDelay } from './common';

export interface MfaChallenge {
  mfaRequired: true;
  mode: 'verify' | 'setup';
  challengeToken: string;
  expiresIn: number;
}

export interface MfaStatus {
  enabled: boolean;
  /** The organisation requires it for everyone (can't be turned off). */
  required: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
}

export interface MfaSecret {
  /** otpauth:// link the authenticator app reads from the QR code. */
  otpauthUrl: string;
  /** The same key, for typing in by hand. */
  secret: string;
}

interface UserMfa {
  secret: string | null;
  pendingSecret: string | null;
  enabledAt: string | null;
  recoveryCodes: string[];
}

interface Challenge {
  userId: string;
  mode: 'verify' | 'setup';
  expires: number;
  attempts: number;
  pendingSecret: string | null;
}

/** The "server" side: per-user secrets and open sign-in challenges. */
const useMfaStore = create<{ byUser: Record<string, UserMfa> }>(() => ({ byUser: {} }));
const challenges = new Map<string, Challenge>();
/** Replay guard: a code that already worked can't be used again in its window. */
const usedCodes = new Map<string, number>();

const CHALLENGE_TTL_S = 300;
const MAX_ATTEMPTS = 5;
const ISSUER = 'FlowDesk';
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

/** Shaped like an axios error, so screens read `response.data.message` on both branches. */
function apiError(status: number, message: string): Error {
  return Object.assign(new Error(message), { response: { status, data: { message } } });
}

// ── TOTP ─────────────────────────────────────────────────────────────────────

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function randomBase32(chars = 32): string {
  const bytes = crypto.getRandomValues(new Uint8Array(chars));
  return Array.from(bytes, (b) => B32[b % 32]).join('');
}

function base32Decode(s: string): Uint8Array<ArrayBuffer> {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const c of s.replace(/=+$/, '').toUpperCase()) {
    const i = B32.indexOf(c);
    if (i < 0) continue;
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

async function totpAt(secret: string, counter: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', base32Decode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new ArrayBuffer(8);
  const view = new DataView(msg);
  view.setUint32(0, Math.floor(counter / 2 ** 32));
  view.setUint32(4, counter >>> 0);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, '0');
}

async function verifyTotp(userId: string, secret: string, code: string): Promise<boolean> {
  if (!/^\d{6}$/.test(code)) return false;
  const now = Date.now();
  for (const [k, exp] of usedCodes) if (exp < now) usedCodes.delete(k);
  const replayKey = `${userId}:${code}`;
  if (usedCodes.has(replayKey)) return false;
  const step = Math.floor(now / 30_000);
  for (const d of [-1, 0, 1]) {
    if ((await totpAt(secret, step + d)) === code) {
      usedCodes.set(replayKey, now + 90_000);
      return true;
    }
  }
  return false;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function newRecoveryCodes(): string[] {
  return Array.from({ length: 10 }, () => {
    const b = crypto.getRandomValues(new Uint8Array(8));
    const s = Array.from(b, (x) => RECOVERY_ALPHABET[x % RECOVERY_ALPHABET.length]).join('');
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
}

const normaliseRecovery = (code: string) => code.replace(/[\s-]/g, '').toUpperCase();

function otpauth(user: User, secret: string): MfaSecret {
  const label = encodeURIComponent(`${ISSUER}:${user.email}`);
  return { secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=${ISSUER}&algorithm=SHA1&digits=6&period=30` };
}

const record = (userId: string): UserMfa =>
  useMfaStore.getState().byUser[userId] ?? { secret: null, pendingSecret: null, enabledAt: null, recoveryCodes: [] };

function save(userId: string, patch: Partial<UserMfa>) {
  useMfaStore.setState((s) => ({ byUser: { ...s.byUser, [userId]: { ...record(userId), ...patch } } }));
  // Mirror the flag onto the user, like the API's formatUser({ mfaEnabled }).
  const enabled = !!record(userId).enabledAt;
  useUserStore.getState().updateUser(userId, { mfaEnabled: enabled });
  if (useAuthStore.getState().currentUser?.id === userId) useAuthStore.getState().updateCurrentUser({ mfaEnabled: enabled });
}

/** Authenticator code, or (when allowed) a one-time recovery code. */
async function checkCode(userId: string, code: string, allowRecovery: boolean): Promise<{ ok: boolean; usedRecoveryCode?: boolean }> {
  const r = record(userId);
  if (r.secret && (await verifyTotp(userId, r.secret, code.trim()))) return { ok: true };
  if (allowRecovery) {
    const given = normaliseRecovery(code);
    const idx = r.recoveryCodes.findIndex((c) => normaliseRecovery(c) === given);
    if (given.length === 8 && idx >= 0) {
      save(userId, { recoveryCodes: r.recoveryCodes.filter((_, i) => i !== idx) });
      return { ok: true, usedRecoveryCode: true };
    }
  }
  return { ok: false };
}

function me(): User {
  const u = useAuthStore.getState().currentUser;
  if (!u) throw apiError(401, 'Unauthorized');
  return u;
}

const isEnabled = (userId: string) => !!record(userId).enabledAt;
const orgRequires = () => !!useSettingsStore.getState().settings.mfaRequired;

// ── API ──────────────────────────────────────────────────────────────────────

export const mfaApi = {
  /** After a correct password: null to sign straight in, or the code step to show. */
  afterPassword(user: User): MfaChallenge | null {
    const mode = isEnabled(user.id) ? 'verify' : orgRequires() ? 'setup' : null;
    if (!mode) return null;
    const challengeToken = crypto.randomUUID();
    challenges.set(challengeToken, { userId: user.id, mode, expires: Date.now() + CHALLENGE_TTL_S * 1000, attempts: 0, pendingSecret: null });
    return { mfaRequired: true, mode, challengeToken, expiresIn: CHALLENGE_TTL_S };
  },

  /** Sign-in step for organisations that require MFA: a new secret to scan. */
  async startChallengeSetup(challengeToken: string): Promise<MfaSecret> {
    const c = challenges.get(challengeToken);
    if (!c || c.expires < Date.now() || c.mode !== 'setup') throw apiError(401, 'MFA_CHALLENGE_EXPIRED');
    const user = useUserStore.getState().users.find((u) => u.id === c.userId);
    if (!user) throw apiError(401, 'MFA_CHALLENGE_EXPIRED');
    c.pendingSecret = randomBase32();
    return mockDelay(otpauth(user, c.pendingSecret));
  },

  /** Finishes a held sign-in. Returns the user to sign in, plus recovery codes when this step set MFA up. */
  async completeChallenge(challengeToken: string, code: string): Promise<{ user: User; recoveryCodes?: string[]; usedRecoveryCode?: boolean }> {
    await mockDelay(null, 300);
    const c = challenges.get(challengeToken);
    if (!c || c.expires < Date.now()) {
      challenges.delete(challengeToken);
      throw apiError(401, 'MFA_CHALLENGE_EXPIRED');
    }
    const user = useUserStore.getState().users.find((u) => u.id === c.userId);
    if (!user) throw apiError(401, 'MFA_CHALLENGE_EXPIRED');

    let result: { ok: boolean; usedRecoveryCode?: boolean; recoveryCodes?: string[] };
    if (c.mode === 'setup') {
      const ok = !!c.pendingSecret && (await verifyTotp(user.id, c.pendingSecret, code.trim()));
      result = { ok };
      if (ok) {
        const recoveryCodes = newRecoveryCodes();
        save(user.id, { secret: c.pendingSecret, pendingSecret: null, enabledAt: new Date().toISOString(), recoveryCodes });
        result.recoveryCodes = recoveryCodes;
        recordAudit({ action: 'mfa.enable', entityType: 'auth', actor: user });
      }
    } else {
      result = await checkCode(user.id, code, true);
    }

    if (!result.ok) {
      c.attempts += 1;
      if (c.attempts >= MAX_ATTEMPTS) {
        challenges.delete(challengeToken);
        throw apiError(401, 'MFA_TOO_MANY_ATTEMPTS');
      }
      throw apiError(401, 'MFA_INVALID_CODE');
    }
    challenges.delete(challengeToken);
    return { user: { ...user, mfaEnabled: true }, recoveryCodes: result.recoveryCodes, usedRecoveryCode: result.usedRecoveryCode };
  },

  status(): Promise<MfaStatus> {
    const r = record(me().id);
    return mockDelay({ enabled: !!r.enabledAt, required: orgRequires(), enabledAt: r.enabledAt, recoveryCodesLeft: r.recoveryCodes.length });
  },

  startSetup(): Promise<MfaSecret> {
    const user = me();
    if (isEnabled(user.id)) return Promise.reject(apiError(400, 'Your authenticator app is already set up.'));
    const pendingSecret = randomBase32();
    save(user.id, { pendingSecret });
    return mockDelay(otpauth(user, pendingSecret));
  },

  async enable(code: string): Promise<{ recoveryCodes: string[] }> {
    await mockDelay(null, 300);
    const user = me();
    const r = record(user.id);
    if (!r.pendingSecret) throw apiError(400, 'The set-up expired. Start again.');
    if (!(await verifyTotp(user.id, r.pendingSecret, code.trim()))) throw apiError(400, "That code didn't match. Check the time on your phone and try the newest code.");
    const recoveryCodes = newRecoveryCodes();
    save(user.id, { secret: r.pendingSecret, pendingSecret: null, enabledAt: new Date().toISOString(), recoveryCodes });
    recordAudit({ action: 'mfa.enable', entityType: 'auth', actor: user });
    return { recoveryCodes };
  },

  async disable(code: string): Promise<void> {
    await mockDelay(null, 300);
    const user = me();
    if (orgRequires()) throw apiError(403, 'Your organisation requires two-step sign-in, so it cannot be turned off.');
    if (!isEnabled(user.id)) throw apiError(400, 'Two-step sign-in is not turned on.');
    if (!(await checkCode(user.id, code, true)).ok) throw apiError(400, "That code didn't match.");
    save(user.id, { secret: null, pendingSecret: null, enabledAt: null, recoveryCodes: [] });
    recordAudit({ action: 'mfa.disable', entityType: 'auth', actor: user });
  },

  async regenerateRecoveryCodes(code: string): Promise<{ recoveryCodes: string[] }> {
    await mockDelay(null, 300);
    const user = me();
    if (!isEnabled(user.id)) throw apiError(400, 'Two-step sign-in is not turned on.');
    if (!(await checkCode(user.id, code, true)).ok) throw apiError(400, "That code didn't match.");
    const recoveryCodes = newRecoveryCodes();
    save(user.id, { recoveryCodes });
    recordAudit({ action: 'mfa.recovery_codes', entityType: 'auth', actor: user });
    return { recoveryCodes };
  },

  /** Root admin: remove a user's authenticator (lost phone). */
  async resetUser(userId: string): Promise<void> {
    await mockDelay(null, 300);
    if (me().role !== 'root_admin') throw apiError(403, 'Forbidden');
    save(userId, { secret: null, pendingSecret: null, enabledAt: null, recoveryCodes: [] });
    recordAudit({ action: 'mfa.reset', entityType: 'user', entityId: userId });
  },
};

/** For the e2e tests on main: the current code for a secret (the browser has no other "phone"). */
export const totpNow = (secret: string) => totpAt(secret, Math.floor(Date.now() / 30_000));
