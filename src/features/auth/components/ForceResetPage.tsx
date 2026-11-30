import { cn } from '@/lib/cn';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import logo from '../../../assets/logo.png';
import { useAuthStore } from '../../../store/authStore';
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

export function ForceResetPage() {
  const navigate = useNavigate();
  const markOnboarded = useAuthStore((s) => s.markOnboarded);
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwValue, setPwValue] = useState('');

  const { strength, label: strengthLabel } = usePasswordStrength(pwValue);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onSubmit = async (_values: ResetPasswordFormValues) => {
    await new Promise((r) => setTimeout(r, 500));
    markOnboarded();
    navigate('/dashboard');
  };

  const pwProps = register('password', {
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setPwValue(e.target.value),
  });

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-base p-6">
      <div className="w-full max-w-110 bg-bg-elevated border border-border-default rounded-xl p-10 shadow-(--shadow-lg)">
        <div className="flex items-center gap-3 mb-8">
          <img className="h-12 object-contain" src={logo} alt="Bet9ja" />
        </div>

        <h1 className="text-2xl font-bold text-text-primary mb-1">Set your password</h1>
        <p className="text-sm text-text-secondary leading-relaxed mb-8">
          This is your first login. Create a secure password to continue.
        </p>

        <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)} noValidate>
          {/* New password */}
          <div className="flex flex-col gap-1">
            <label htmlFor="password" className="text-sm font-medium text-text-primary">New password</label>
            <div className="relative">
              <input
                id="password"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                className={cn('w-full pt-2.5 pr-10 pb-2.5 pl-3.5 border border-border-default rounded-md text-sm bg-bg-elevated text-text-primary outline-none box-border transition-colors duration-150 ease-ui focus:border-primary focus:shadow-(--shadow-focus)', errors.password && 'border-error!')}
                {...pwProps}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer text-text-tertiary p-0 flex items-center"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {pwValue && (
              <div className="mt-2">
                <div className="h-1 bg-bg-muted rounded-full overflow-hidden">
                  <div
                    className={cn('h-full rounded-full transition-[width,background-color] duration-250 ease-ui', STRENGTH_FILL_CLASS[strength])}
                    style={{ width: STRENGTH_WIDTHS[strength] }}
                  />
                </div>
                <p className="text-xs text-text-tertiary mt-1">
                  Password strength: <strong>{strengthLabel}</strong>
                </p>
              </div>
            )}
            {errors.password && (
              <p className="text-xs text-error">{errors.password.message}</p>
            )}
          </div>

          {/* Confirm password */}
          <div className="flex flex-col gap-1">
            <label htmlFor="confirmPassword" className="text-sm font-medium text-text-primary">Confirm password</label>
            <div className="relative">
              <input
                id="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                className={cn('w-full pt-2.5 pr-10 pb-2.5 pl-3.5 border border-border-default rounded-md text-sm bg-bg-elevated text-text-primary outline-none box-border transition-colors duration-150 ease-ui focus:border-primary focus:shadow-(--shadow-focus)', errors.confirmPassword && 'border-error!')}
                {...register('confirmPassword')}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer text-text-tertiary p-0 flex items-center"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-error">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button type="submit" className="w-full py-2.5 px-4 bg-primary text-white border-0 rounded-md text-sm font-semibold cursor-pointer transition-all duration-150 ease-ui [&:hover:not(:disabled)]:bg-primary-hover disabled:opacity-70 disabled:cursor-not-allowed mt-2" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Set password & continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
