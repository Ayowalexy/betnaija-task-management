import { cn } from '@/lib/cn';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import logo from '../../../assets/logo.png';
import { useAuthStore } from '../../../store/authStore';
import { useUserStore } from '../../../store/userStore';
import { recordAudit } from '../../../store/auditStore';
import { loginSchema } from '../schemas';
import type { LoginFormValues } from '../types';
import { findTestAccount } from '../../../mocks/testAccounts';

export function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const [showPassword, setShowPassword] = useState(false);
  const [searchParams] = useSearchParams();
  const [loginError, setLoginError] = useState<string | null>(
    searchParams.get('reason') === 'disabled' ? 'Your access to the portal has been disabled. Contact your administrator.' : null,
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setLoginError(null);
    // Simulate async login
    await new Promise((r) => setTimeout(r, 600));
    const users = useUserStore.getState().users;
    const testAccount = findTestAccount(values.email);
    if (testAccount && values.password !== testAccount.password) {
      recordAudit({ action: 'login', entityType: 'auth', outcome: 'failure', errorMessage: 'Invalid user credentials', actor: null, body: { email: values.email } });
      setLoginError('Incorrect email or password.');
      return;
    }
    const user = testAccount
      ? users.find((u) => u.id === testAccount.userId && u.status !== 'removed')
      : users.find((u) => u.email === values.email && u.status !== 'removed');
    if (!user) {
      recordAudit({ action: 'login', entityType: 'auth', outcome: 'failure', errorMessage: 'Invalid user credentials', actor: null, body: { email: values.email } });
      setLoginError('No account found with that email address.');
      return;
    }
    if (user.status !== 'active') {
      recordAudit({ action: 'login', entityType: 'auth', outcome: 'failure', errorMessage: 'Account disabled', actor: user });
      setLoginError('This account has been disabled. Contact your administrator.');
      return;
    }
    recordAudit({ action: 'login', entityType: 'auth', actor: user });
    login(user);
    navigate(user.isFirstLogin ? '/reset-password' : '/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-base p-6">
      <div className="w-full max-w-110 bg-bg-elevated border border-border-default rounded-xl p-10 shadow-(--shadow-lg)">
        <div className="flex items-center gap-3 mb-8">
          <img className="h-12 object-contain" src={logo} alt="Bet9ja" />
        </div>

        <h1 className="text-2xl font-bold text-text-primary mx-0 mt-0 mb-1">Welcome back</h1>
        <p className="text-sm text-text-secondary mx-0 mt-0 mb-8">Sign in to your workspace</p>

        <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)} noValidate>
          {loginError && <div className="bg-error-bg border border-error-border rounded-md py-3 px-4 text-error-text text-sm">{loginError}</div>}

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5" htmlFor="email">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              className={cn(
                'w-full rounded-md border bg-bg-elevated py-2.5 px-3.5 text-sm text-text-primary outline-none',
                errors.email ? 'border-error' : 'border-border-default',
              )}
              {...register('email')}
            />
            {errors.email && (
              <p className="mx-0 text-xs text-error mt-1 mb-0">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                className={cn(
                  'w-full rounded-md border bg-bg-elevated py-2.5 pl-3.5 pr-10 text-sm text-text-primary outline-none',
                  errors.password ? 'border-error' : 'border-border-default',
                )}
                {...register('password')}
              />
              <button className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer text-text-tertiary p-0 flex"
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password && (
              <p className="mx-0 text-xs text-error mt-1 mb-0">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className={cn(
              'mt-2 w-full rounded-md border-0 px-4 py-2.5 text-sm font-semibold text-white transition-all duration-150 ease-ui',
              isSubmitting ? 'cursor-not-allowed bg-primary-hover opacity-80' : 'cursor-pointer bg-primary',
            )}
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
