import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format, formatDistanceToNow } from 'date-fns';
import { Check, Eye, EyeOff, KeyRound, LogOut, Monitor, Smartphone, Tablet, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Badge, Button, Input } from '@/components/ui/index';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { profileApi } from '@/api/profile';
import type { ProfileSession } from '@/api/profile';
import { usePasswordStrength } from '../../auth/hooks/usePasswordStrength';
import { changePasswordSchema } from '../schemas';
import type { ChangePasswordFormData } from '../schemas';
import { SettingsSection } from './SettingsSection';

const RULES = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'An uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'A number', test: (p: string) => /[0-9]/.test(p) },
  { label: 'A symbol (e.g. ! @ #)', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

/** Bar colour per strength step (1–4 segments filled). */
const STRENGTH = [
  { bars: 0, tone: 'bg-bg-muted', text: 'text-text-tertiary' },
  { bars: 1, tone: 'bg-error', text: 'text-error' },
  { bars: 2, tone: 'bg-warning', text: 'text-warning-text' },
  { bars: 3, tone: 'bg-info', text: 'text-info-text' },
  { bars: 4, tone: 'bg-success', text: 'text-success-text' },
];

function DeviceIcon({ type }: { type: ProfileSession['deviceType'] }): ReactElement {
  if (type === 'mobile') return <Smartphone size={20} />;
  if (type === 'tablet') return <Tablet size={20} />;
  return <Monitor size={20} />;
}

function sessionTitle(s: ProfileSession): string {
  const browser = s.browser === 'Unknown browser' ? 'Unknown browser' : s.browser;
  return s.os === 'Unknown OS' ? browser : `${browser} on ${s.os}`;
}

/** "Where you're signed in": live sessions from the API, with per-device and bulk sign-out. */
function SessionsPanel(): ReactElement {
  const { toast } = useToast();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const [sessions, setSessions] = useState<ProfileSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);

  const load = useCallback(async () => {
    try {
      setSessions(await profileApi.sessions());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your sessions.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function signOutSession(s: ProfileSession) {
    setBusyId(s.id);
    try {
      await profileApi.revokeSession(s.id);
      toast({ type: 'success', message: `Signed out of ${sessionTitle(s)}.` });
      await load();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Could not sign that device out.' });
    } finally {
      setBusyId(null);
    }
  }

  async function signOutOthers() {
    setRevokingAll(true);
    try {
      const { revoked } = await profileApi.revokeOtherSessions();
      toast({ type: 'success', message: revoked ? `Signed out of ${revoked} other ${revoked === 1 ? 'device' : 'devices'}.` : 'No other devices were signed in.' });
      setConfirmAll(false);
      await load();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Could not sign out other devices.' });
    } finally {
      setRevokingAll(false);
    }
  }

  async function signOutHere() {
    await logout();
    navigate('/login', { replace: true });
  }

  const others = sessions?.filter((s) => !s.isCurrent).length ?? 0;

  return (
    <SettingsSection
      title="Where you're signed in"
      description="If you don't recognise a device, sign it out and change your password."
      footer={
        others > 0 ? (
          <Button variant="outline" size="sm" leftIcon={<LogOut size={14} />} onClick={() => setConfirmAll(true)}>
            Sign out all other devices
          </Button>
        ) : undefined
      }
    >
      {error ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-text-secondary">
          <span className="flex-1">{error}</span>
          <Button variant="outline" size="sm" onClick={() => void load()}>Try again</Button>
        </div>
      ) : !sessions ? (
        <p className="text-sm text-text-tertiary">Loading your sessions…</p>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-text-tertiary">No active sessions found.</p>
      ) : (
        <ul className="-my-2 divide-y divide-border-subtle">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-4 py-3">
              <span
                className={cn(
                  'flex size-11 shrink-0 items-center justify-center rounded-lg',
                  s.isCurrent ? 'bg-primary-subtle text-primary' : 'bg-bg-subtle text-text-secondary',
                )}
                aria-hidden="true"
              >
                <DeviceIcon type={s.deviceType} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-text-primary">{sessionTitle(s)}</p>
                  {s.isCurrent && <Badge variant="success" size="sm" dot>This device</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-text-tertiary">
                  Signed in {format(new Date(s.signedInAt), "d MMM yyyy 'at' HH:mm")}
                  {s.ipAddress ? ` · ${s.ipAddress}` : ''}
                  {!s.isCurrent && ` · Active ${formatDistanceToNow(new Date(s.lastActiveAt), { addSuffix: true })}`}
                </p>
              </div>
              {s.isCurrent ? (
                <Button variant="outline" size="sm" leftIcon={<LogOut size={14} />} onClick={() => void signOutHere()}>
                  Sign out
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<LogOut size={14} />}
                  loading={busyId === s.id}
                  disabled={!!busyId && busyId !== s.id}
                  onClick={() => void signOutSession(s)}
                >
                  Sign out
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        isOpen={confirmAll}
        onClose={() => setConfirmAll(false)}
        onConfirm={() => void signOutOthers()}
        loading={revokingAll}
        title="Sign out all other devices?"
        description={`You'll stay signed in here. The other ${others === 1 ? 'device' : `${others} devices`} will need to sign in again.`}
        confirmLabel="Sign out others"
        danger
      />
    </SettingsSection>
  );
}

export function SecuritySection(): ReactElement {
  const { toast } = useToast();
  const [show, setShow] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormData>({ resolver: zodResolver(changePasswordSchema) });
  const newPw = useWatch({ control, name: 'newPassword' }) ?? '';
  const { score, label } = usePasswordStrength(newPw);
  // usePasswordStrength labels: ≤1 Weak, 2 Fair, 3 Strong, 4–5 Very strong → 1–4 bars
  const step = !newPw ? STRENGTH[0] : STRENGTH[Math.min(4, Math.max(1, score))];

  async function onSave(data: ChangePasswordFormData) {
    setServerError(null);
    try {
      const res = await profileApi.changePassword(data.currentPassword, data.newPassword);
      reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast({ type: 'success', message: res.message || 'Password updated.' });
    } catch (err) {
      // Keycloak's reason (wrong current password, policy failures) comes through as the message.
      const message = err instanceof Error ? err.message : 'Failed to change password.';
      setServerError(message);
      toast({ type: 'error', message });
    }
  }

  const eye = (
    <button type="button" onClick={() => setShow((v) => !v)} className="flex cursor-pointer text-text-tertiary hover:text-text-primary" aria-label={show ? 'Hide passwords' : 'Show passwords'}>
      {show ? <EyeOff size={15} /> : <Eye size={15} />}
    </button>
  );

  return (
    <>
      <form onSubmit={handleSubmit(onSave)} noValidate>
        <SettingsSection
          title="Password"
          description="Use a long password you don't use anywhere else. You'll stay signed in on this device after changing it."
          footer={
            <Button type="submit" size="sm" leftIcon={<KeyRound size={14} />} loading={isSubmitting}>
              Update password
            </Button>
          }
        >
          <div className="grid gap-5">
            <Input label="Current password" type={show ? 'text' : 'password'} autoComplete="current-password" rightIcon={eye} error={errors.currentPassword?.message} {...register('currentPassword')} />
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Input label="New password" type={show ? 'text' : 'password'} autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
                <div className="mt-2.5 flex items-center gap-2" aria-live="polite">
                  <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
                    {[1, 2, 3, 4].map((i) => (
                      <span key={i} className={cn('h-1.5 rounded-full transition-colors duration-150 ease-ui', i <= step.bars ? step.tone : 'bg-bg-muted')} />
                    ))}
                  </div>
                  <span className={cn('w-20 text-right text-xs font-medium', step.text)}>{newPw ? label : 'Strength'}</span>
                </div>
              </div>
              <Input label="Confirm new password" type={show ? 'text' : 'password'} autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
            </div>
            {serverError && (
              <p role="alert" className="rounded-md bg-error-bg px-3 py-2 text-sm text-error">{serverError}</p>
            )}
            <ul className="grid gap-2 rounded-lg bg-bg-subtle p-4 sm:grid-cols-2">
              {RULES.map((r) => {
                const ok = r.test(newPw);
                return (
                  <li key={r.label} className={cn('flex items-center gap-2 text-sm', ok ? 'text-success-text' : 'text-text-tertiary')}>
                    <span className={cn('flex size-4 items-center justify-center rounded-full', ok ? 'bg-success text-white' : 'bg-bg-muted')} aria-hidden="true">
                      {ok ? <Check size={11} strokeWidth={3} /> : <X size={10} strokeWidth={3} />}
                    </span>
                    {r.label}
                  </li>
                );
              })}
            </ul>
          </div>
        </SettingsSection>
      </form>

      <SessionsPanel />
    </>
  );
}
