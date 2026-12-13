import { create } from 'zustand';
import { recordAudit } from './auditStore';

/**
 * Mock organisation settings (the API build reads/writes GET/PATCH /settings). Secrets behave
 * like the API's: the SMTP password and Paystack secret key are write-only — the "server" keeps
 * them, and reads only say whether one is saved (plus the secret key's last four characters).
 */
export type SmtpProvider = 'office365' | 'gmail' | 'custom';
export type SmtpEncryption = 'tls' | 'ssl' | 'none';

export interface SmtpConfig {
  provider: SmtpProvider | null;
  host: string | null;
  port: number | null;
  encryption: SmtpEncryption | null;
  username: string | null;
  /** Always null on read: the saved password is write-only. */
  password: string | null;
  passwordSet?: boolean;
  senderName: string | null;
  senderEmail: string | null;
}

export interface OrgSettings {
  orgName: string;
  orgLogoUrl: string | null;
  paystackPublicKey: string | null;
  /** Always null on read: the saved secret key is write-only. */
  paystackSecretKey: string | null;
  paystackSecretKeySet?: boolean;
  /** Last four characters of the saved secret key, e.g. "…a1b2". */
  paystackSecretKeyHint?: string | null;
  notifChannels: { email: boolean; teams: boolean; sms: boolean; whatsapp: boolean };
  smtp: SmtpConfig;
  /** Everyone must sign in with an authenticator app code (two-step sign-in). */
  mfaRequired: boolean;
}

export interface UpdateSettingsPayload {
  orgName?: string;
  paystackPublicKey?: string;
  paystackSecretKey?: string;
  notifChannels?: Partial<OrgSettings['notifChannels']>;
  smtp?: Partial<SmtpConfig>;
  mfaRequired?: boolean;
}

interface Secrets {
  smtpPassword: string | null;
  paystackSecretKey: string | null;
}

interface SettingsStore {
  /** What a GET would return (secrets masked). */
  settings: OrgSettings;
  update: (payload: UpdateSettingsPayload) => Promise<OrgSettings>;
  uploadLogo: (file: File) => Promise<{ logoUrl: string }>;
  testSmtp: (to: string, smtp: Partial<SmtpConfig>) => Promise<{ message: string }>;
}

const secrets: Secrets = { smtpPassword: 'mock-app-password', paystackSecretKey: 'sk_test_4f9c2e8b7d1a6e3f5c0b9a2d8e7f1c4a3b2d' };

function masked(s: Omit<OrgSettings, 'paystackSecretKey' | 'paystackSecretKeySet' | 'paystackSecretKeyHint'>): OrgSettings {
  return {
    ...s,
    paystackSecretKey: null,
    paystackSecretKeySet: !!secrets.paystackSecretKey,
    paystackSecretKeyHint: secrets.paystackSecretKey ? `…${secrets.paystackSecretKey.slice(-4)}` : null,
    smtp: { ...s.smtp, password: null, passwordSet: !!secrets.smtpPassword },
  };
}

const wait = (ms = 300) => new Promise((r) => setTimeout(r, ms));

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  settings: masked({
    orgName: 'Bet9ja',
    orgLogoUrl: null,
    paystackPublicKey: 'pk_test_9b1e7c3d5a2f4e6b8c0d1a3e5f7b9c2d4e6a8b0c',
    notifChannels: { email: true, teams: true, sms: false, whatsapp: false },
    mfaRequired: false,
    smtp: {
      provider: 'office365',
      host: 'smtp.office365.com',
      port: 587,
      encryption: 'tls',
      username: 'notifications@bet9ja.com',
      password: null,
      senderName: 'Bet9ja Support',
      senderEmail: 'no-reply@bet9ja.com',
    },
  }),

  update: async (payload) => {
    await wait();
    if (payload.orgName !== undefined && !payload.orgName.trim()) throw new Error('Organization name is required');
    if (payload.smtp?.password) secrets.smtpPassword = payload.smtp.password;
    if (payload.paystackSecretKey) secrets.paystackSecretKey = payload.paystackSecretKey;
    const cur = get().settings;
    const { password: _password, ...smtpRest } = payload.smtp ?? {};
    const next = masked({
      ...cur,
      ...(payload.orgName !== undefined ? { orgName: payload.orgName } : {}),
      ...(payload.paystackPublicKey !== undefined ? { paystackPublicKey: payload.paystackPublicKey || null } : {}),
      ...(payload.mfaRequired !== undefined ? { mfaRequired: payload.mfaRequired } : {}),
      notifChannels: { ...cur.notifChannels, ...payload.notifChannels },
      smtp: { ...cur.smtp, ...smtpRest },
    });
    set({ settings: next });
    // Never log secret values.
    recordAudit({
      action: 'update',
      entityType: 'settings',
      body: {
        ...payload,
        ...(payload.paystackSecretKey ? { paystackSecretKey: '[redacted]' } : {}),
        ...(payload.smtp ? { smtp: { ...payload.smtp, ...(payload.smtp.password ? { password: '[redacted]' } : {}) } } : {}),
      },
    });
    return next;
  },

  uploadLogo: async (file) => {
    await wait(500);
    // Mock upload: the logo stays in this tab as a blob link.
    const logoUrl = URL.createObjectURL(file);
    set((s) => ({ settings: { ...s.settings, orgLogoUrl: logoUrl } }));
    recordAudit({ action: 'logo.update', entityType: 'settings', body: { name: file.name } });
    return { logoUrl };
  },

  testSmtp: async (to, smtp) => {
    await wait(1200);
    if (!smtp.host || !smtp.port) throw new Error('Enter the SMTP host and port first.');
    if (!smtp.password && !secrets.smtpPassword) throw new Error('Enter the SMTP password first.');
    return { message: `Test email sent to ${to}` };
  },
}));
