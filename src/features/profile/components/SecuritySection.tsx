import { useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { Check, Eye, EyeOff, KeyRound, LogOut, Monitor, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { User } from '@/types/index';
import { Badge, Button, Input } from '@/components/ui/index';
import { useAuthStore } from '@/store/authStore';
import { recordAudit } from '@/store/auditStore';
import { useToast } from '@/hooks/useToast';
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

function browserName(): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

export function SecuritySection({ user }: { user: User }): ReactElement {
  const { toast } = useToast();
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const [show, setShow] = useState(false);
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

  function onSave() {
    recordAudit({ action: 'password.update', entityType: 'profile', entityId: user.id });
    reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
    toast({ type: 'success', message: 'Password updated.' });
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

      <SettingsSection title="Where you're signed in" description="If you don't recognise a session, change your password and sign out.">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex size-11 items-center justify-center rounded-lg bg-primary-subtle text-primary" aria-hidden="true">
            <Monitor size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-text-primary">{browserName()}</p>
              <Badge variant="success" size="sm" dot>This device</Badge>
            </div>
            <p className="mt-0.5 text-xs text-text-tertiary">
              Signed in {user.lastLogin ? format(new Date(user.lastLogin), "d MMM yyyy 'at' HH:mm") : 'recently'} · Lagos, NG
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<LogOut size={14} />}
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
          >
            Sign out
          </Button>
        </div>
      </SettingsSection>
    </>
  );
}
