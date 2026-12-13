import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { cn } from '@/lib/cn';
import wordmark from '../../../assets/logo-wordmark.png';
import { useAuthStore } from '../../../store/authStore';
import { useUserStore } from '../../../store/userStore';
import { recordAudit } from '../../../store/auditStore';
import { loginSchema } from '../schemas';
import type { LoginFormValues } from '../types';
import { findTestAccount } from '../../../mocks/testAccounts';
import { mfaApi } from '../../../services/mfa';
import type { MfaChallenge } from '../../../services/mfa';
import type { User } from '../../../types/index';
import { MfaStep } from './MfaStep';

/** Messages for /login?reason=… (set when a session ends without the user signing out). */
const REASON_MESSAGES: Record<string, { tone: 'error' | 'success'; text: string }> = {
  disabled: { tone: 'error', text: 'Your access to the portal has been disabled. Contact your administrator.' },
  revoked: { tone: 'error', text: 'You were signed out from another device. Sign in again to continue.' },
  'setup-complete': { tone: 'success', text: 'Your password is set. Sign in with your new password.' },
};

/** Glass input — also neutralises Chrome's light-blue autofill background. */
const INPUT =
  'peer h-13 w-full rounded-2xl border bg-white/70 pl-12 text-[15px] text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] outline-none transition-[border-color,background-color,box-shadow] duration-150 ease-ui ' +
  'hover:bg-white/90 focus:bg-white focus:ring-4 ' +
  '[&:-webkit-autofill]:[-webkit-text-fill-color:#0f172a] [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff]';

/** Frosted pane used for the decorative shapes behind the card. */
const PANE = 'absolute border border-white/80 bg-white/40 shadow-[0_8px_32px_rgba(15,23,42,0.08)] backdrop-blur-xl';

export function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  /** Set when the password was right but an authenticator code is still needed. */
  const [challenge, setChallenge] = useState<{ value: MfaChallenge; email: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [searchParams] = useSearchParams();
  const reason = REASON_MESSAGES[searchParams.get('reason') ?? ''];
  const [loginError, setLoginError] = useState<string | null>(reason?.tone === 'error' ? reason.text : null);
  const [notice, setNotice] = useState<string | null>(reason?.tone === 'success' ? reason.text : null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setLoginError(null);
    setNotice(null);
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
    // Password is right: an authenticator code may still be needed (mirrors POST /auth/login).
    const mfa = mfaApi.afterPassword(user);
    if (mfa) {
      setChallenge({ value: mfa, email: values.email });
      return;
    }
    signIn(user);
  };

  function signIn(user: User) {
    recordAudit({ action: 'login', entityType: 'auth', actor: user });
    login(user);
    navigate(user.isFirstLogin ? '/reset-password' : '/dashboard');
  }

  const restart = useCallback((message?: string) => {
    setChallenge(null);
    setLoginError(message ?? null);
  }, []);

  const tone = (hasError: boolean) =>
    hasError
      ? 'border-[#f87171] focus:border-[#ef4444] focus:ring-[#ef4444]/15'
      : 'border-slate-200 focus:border-[#4f6ef7] focus:ring-[#4f6ef7]/15';
  const fieldError = errors.email?.message ?? errors.password?.message;

  return (
    <div className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-white px-5 py-10 font-sans">
      {/* ── Ambient light: brand colours drifting behind the glass ── */}
      <div className="pointer-events-none absolute inset-0 -z-20" aria-hidden="true">
        <div className="absolute left-[8%] top-[6%] size-[30rem] animate-blob rounded-full bg-[#c7d2fe] opacity-70 blur-[110px] motion-reduce:animate-none" />
        <div className="absolute bottom-[2%] left-[30%] size-[26rem] animate-blob rounded-full bg-[#bbf7d0] opacity-70 blur-[110px] [animation-delay:-8s] motion-reduce:animate-none" />
        <div className="absolute right-[6%] top-[22%] size-[24rem] animate-blob rounded-full bg-[#fecdd3] opacity-60 blur-[110px] [animation-delay:-14s] motion-reduce:animate-none" />
      </div>

      {/* ── Frosted shapes (decorative) ── */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className={`${PANE} left-[12%] top-[14%] hidden size-44 rotate-12 animate-float rounded-[2.5rem] motion-reduce:animate-none md:block`} />
        <div className={`${PANE} bottom-[12%] right-[14%] hidden size-56 animate-float rounded-full [animation-delay:-3s] motion-reduce:animate-none md:block`} />
        <div className={`${PANE} right-[22%] top-[10%] hidden size-20 -rotate-12 animate-float rounded-3xl [animation-delay:-5s] motion-reduce:animate-none lg:block`} />
        <div className={`${PANE} bottom-[18%] left-[18%] hidden h-24 w-40 rotate-[-8deg] animate-float rounded-[2rem] [animation-delay:-1.5s] motion-reduce:animate-none lg:block`} />
        <div className="absolute left-1/2 top-1/2 size-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-900/[0.05]" />
        <div className="absolute left-1/2 top-1/2 size-[62rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-900/[0.035]" />
      </div>

      {/* ── Card ── */}
      <main className="w-full max-w-[400px] animate-fade-up motion-reduce:animate-none">
        <div className="relative overflow-hidden rounded-[2rem] border border-white bg-white/55 px-7 pb-8 pt-10 shadow-[0_30px_80px_-24px_rgba(15,23,42,0.18),0_0_0_1px_rgba(15,23,42,0.04)] backdrop-blur-2xl sm:px-9">
          {/* glass edge highlights */}
          <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,255,255,1),transparent)]" aria-hidden="true" />
          <div className="pointer-events-none absolute -top-24 left-1/2 size-48 -translate-x-1/2 rounded-full bg-white/70 blur-3xl" aria-hidden="true" />

          <h1 className="sr-only">Sign in to Bet9ja</h1>
          <img src={wordmark} alt="Bet9ja" className="relative mx-auto h-11 w-auto drop-shadow-[0_2px_8px_rgba(15,23,42,0.08)]" />

          {challenge ? (
            <MfaStep challenge={challenge.value} email={challenge.email} onRestart={restart} onSignedIn={signIn} />
          ) : (
          <form className="relative mt-10 flex flex-col gap-3.5" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="relative">
              <label htmlFor="email" className="sr-only">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="Email address"
                aria-invalid={!!errors.email}
                className={cn(INPUT, 'pr-4', tone(!!errors.email))}
                {...register('email')}
              />
              <Mail size={18} className="pointer-events-none absolute left-4.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors peer-focus:text-[#4f6ef7]" aria-hidden="true" />
            </div>

            <div className="relative">
              <label htmlFor="password" className="sr-only">Password</label>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Password"
                aria-invalid={!!errors.password}
                className={cn(INPUT, 'pr-13', tone(!!errors.password))}
                {...register('password')}
              />
              <Lock size={18} className="pointer-events-none absolute left-4.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors peer-focus:text-[#4f6ef7]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {notice && !loginError && !fieldError && (
              <div role="status" className="flex items-start gap-2 rounded-xl bg-[#f0fdf4]/90 px-3.5 py-2.5 text-[13px] text-[#15803d] ring-1 ring-[#bbf7d0]">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                {notice}
              </div>
            )}

            {(loginError || fieldError) && (
              <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#fef2f2]/90 px-3.5 py-2.5 text-[13px] text-[#b91c1c] ring-1 ring-[#fecaca]">
                <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                {loginError ?? fieldError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              aria-label="Sign in"
              className={cn(
                'group/submit relative mt-3 flex h-13 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl text-[15px] font-semibold text-white',
                'bg-[linear-gradient(135deg,#4f6ef7_0%,#6d5ef5_50%,#8b5cf6_100%)] shadow-[0_12px_28px_-10px_rgba(79,110,247,0.7)]',
                'transition-[transform,box-shadow,filter] duration-150 ease-ui hover:shadow-[0_16px_36px_-10px_rgba(79,110,247,0.85)] hover:brightness-110 active:scale-[0.99]',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4f6ef7]',
                'disabled:cursor-not-allowed disabled:opacity-75',
              )}
            >
              {/* sheen */}
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(110deg,transparent_30%,rgba(255,255,255,0.28)_50%,transparent_70%)] transition-transform duration-700 ease-ui group-hover/submit:translate-x-full" aria-hidden="true" />
              {isSubmitting ? (
                <span className="size-5 animate-spin-fast rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
              ) : (
                <>
                  Sign in
                  <ArrowRight size={17} className="transition-transform duration-150 ease-ui group-hover/submit:translate-x-1" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
          )}
        </div>
      </main>
    </div>
  );
}
