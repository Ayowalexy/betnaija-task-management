import { cn } from '@/lib/cn';
import { useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import logo from '@/assets/logo.png';
import { authApi } from '@/api/auth';
import { resetPasswordSchema } from '../schemas';
import { usePasswordStrength } from '../hooks/usePasswordStrength';
import type { ResetPasswordFormValues } from '../types';

const STRENGTH_WIDTHS = { weak: '25%', fair: '50%', strong: '75%', very_strong: '100%' };
const STRENGTH_FILL_CLASS = {
  weak: 'bg-error',
  fair: 'bg-warning',
  strong: 'bg-success',
  very_strong: 'bg-success-600',
};

const INPUT =
  'w-full pt-2.5 pr-10 pb-2.5 pl-3.5 border border-border-default rounded-md text-sm bg-bg-elevated text-text-primary outline-none box-border transition-colors duration-150 ease-ui focus:border-primary focus:shadow-(--shadow-focus)';
const TOGGLE =
  'absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer text-text-tertiary p-0 flex items-center';
const SUBMIT =
  'w-full py-2.5 px-4 bg-primary text-white border-0 rounded-md text-sm font-semibold cursor-pointer transition-all duration-150 ease-ui [&:hover:not(:disabled)]:bg-primary-hover disabled:opacity-70 disabled:cursor-not-allowed mt-2';

// Unauthenticated account-setup flow: code from the email + new password.
const setupSchema = resetPasswordSchema.safeExtend({
  otp: z.string().trim().min(1, 'Enter the code from your email'),
});
type SetupFormValues = z.infer<typeof setupSchema>;

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-primary">{label}</label>
      {children}
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

function StrengthMeter({ value }: { value: string }) {
  const { strength, label } = usePasswordStrength(value);
  if (!value) return null;
  return (
    <div className="mt-2">
      <div className="h-1 bg-bg-muted rounded-full overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-[width,background-color] duration-250 ease-ui', STRENGTH_FILL_CLASS[strength])}
          style={{ width: STRENGTH_WIDTHS[strength] }}
        />
      </div>
      <p className="text-xs text-text-tertiary mt-1">
        Password strength: <strong>{label}</strong>
      </p>
    </div>
  );
}

export function ForceResetPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // setup=1: the user arrived via ACCOUNT_SETUP_REQUIRED (not signed in) and was emailed a code.
  const isSetupMode = searchParams.get('setup') === '1';
  const setupEmail = isSetupMode ? (sessionStorage.getItem('flowdesk:setup_email') ?? '') : '';

  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwValue, setPwValue] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  const authForm = useForm<ResetPasswordFormValues>({ resolver: zodResolver(resetPasswordSchema) });
  const setupForm = useForm<SetupFormValues>({ resolver: zodResolver(setupSchema) });
  const form = (isSetupMode ? setupForm : authForm) as unknown as typeof authForm;
  const { errors, isSubmitting } = form.formState;

  const onAuthSubmit = async (values: ResetPasswordFormValues) => {
    setFormError(null);
    try {
      await authApi.setPassword(values.password);
      navigate('/dashboard');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save your password. Please try again.');
    }
  };

  const onSetupSubmit = async (values: SetupFormValues) => {
    setFormError(null);
    try {
      await authApi.resetPassword(setupEmail, values.otp, values.password);
      sessionStorage.removeItem('flowdesk:setup_email');
      navigate('/login?reason=setup-complete', { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid or expired code. Please try again.');
    }
  };

  async function resendCode() {
    if (!setupEmail) return;
    await authApi.forgotPassword(setupEmail).catch(() => {});
    setResent(true);
  }

  const pwProps = form.register('password', {
    onChange: (e: ChangeEvent<HTMLInputElement>) => setPwValue(e.target.value),
  });

  if (isSetupMode && !setupEmail) {
    // Opened directly (e.g. a refreshed tab lost the email) — start again from sign in.
    navigate('/login', { replace: true });
    return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-base p-6">
      <div className="w-full max-w-110 bg-bg-elevated border border-border-default rounded-xl p-10 shadow-(--shadow-lg)">
        <div className="flex items-center gap-3 mb-8">
          <img className="h-12 object-contain" src={logo} alt="Bet9ja" />
        </div>

        <h1 className="text-2xl font-bold text-text-primary mb-1">Set your password</h1>
        <p className="text-sm text-text-secondary leading-relaxed mb-8">
          {isSetupMode
            ? <>We sent a setup code to <strong className="text-text-primary">{setupEmail}</strong>. Enter it below with your new password.</>
            : 'This is your first login. Create a secure password to continue.'}
        </p>

        <form
          className="flex flex-col gap-5"
          onSubmit={isSetupMode ? setupForm.handleSubmit(onSetupSubmit) : authForm.handleSubmit(onAuthSubmit)}
          noValidate
        >
          {formError && (
            <div role="alert" className="rounded-md bg-error-bg px-3.5 py-2.5 text-sm text-error">{formError}</div>
          )}

          {isSetupMode && (
            <Field id="otp" label="Setup code" error={setupForm.formState.errors.otp?.message}>
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit code from your email"
                className={cn(INPUT, 'pr-3.5 tracking-widest', setupForm.formState.errors.otp && 'border-error!')}
                {...setupForm.register('otp')}
              />
              <button
                type="button"
                className="self-start cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-primary hover:underline disabled:cursor-default disabled:text-text-tertiary disabled:no-underline"
                onClick={() => void resendCode()}
                disabled={resent}
              >
                {resent ? 'A new code is on its way' : "Didn't get it? Send a new code"}
              </button>
            </Field>
          )}

          <Field id="password" label="New password" error={errors.password?.message}>
            <div className="relative">
              <input
                id="password"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                className={cn(INPUT, errors.password && 'border-error!')}
                {...pwProps}
              />
              <button type="button" className={TOGGLE} onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <StrengthMeter value={pwValue} />
          </Field>

          <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword?.message}>
            <div className="relative">
              <input
                id="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                className={cn(INPUT, errors.confirmPassword && 'border-error!')}
                {...form.register('confirmPassword')}
              />
              <button type="button" className={TOGGLE} onClick={() => setShowConfirm((v) => !v)} aria-label={showConfirm ? 'Hide password' : 'Show password'}>
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>

          <button type="submit" className={SUBMIT} disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Set password & continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
