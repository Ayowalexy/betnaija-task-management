import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, ShieldCheck, Smartphone } from 'lucide-react';
import { cn } from '@/lib/cn';
import { mfaApi } from '@/services/mfa';
import type { MfaChallenge, MfaSecret } from '@/services/mfa';
import type { User } from '@/types/index';
import { MfaCodeInput, MfaQrCode, MfaRecoveryCodes, MfaSecretKey } from '@/components/shared/Mfa';

const PRIMARY =
  'group/submit relative flex h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl text-[15px] font-semibold text-white ' +
  'bg-[linear-gradient(135deg,#4f6ef7_0%,#6d5ef5_50%,#8b5cf6_100%)] shadow-[0_12px_28px_-10px_rgba(79,110,247,0.7)] ' +
  'transition-[transform,box-shadow,filter] duration-150 ease-ui hover:brightness-110 active:scale-[0.99] ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4f6ef7] disabled:cursor-not-allowed disabled:opacity-60';
const LINK = 'cursor-pointer border-0 bg-transparent p-0 text-[13px] font-medium text-[#4f6ef7] hover:underline';

/** API messages that mean this sign-in attempt is over and the password must be entered again. */
const RESTART: Record<string, string> = {
  MFA_CHALLENGE_EXPIRED: 'That sign-in timed out. Enter your password again.',
  MFA_TOO_MANY_ATTEMPTS: 'Too many incorrect codes. Enter your password again.',
};

interface MfaStepProps {
  challenge: MfaChallenge;
  email: string;
  /** The code was right: sign this user in and open the app. */
  onSignedIn: (user: User) => void;
  /** Back to the password form, optionally with a message. */
  onRestart: (message?: string) => void;
}

/**
 * Second sign-in step. `verify`: enter the authenticator (or a recovery) code. `setup`: the
 * organisation requires two-step sign-in, so scan a QR code first, then show recovery codes.
 */
export function MfaStep({ challenge, email, onSignedIn, onRestart }: MfaStepProps) {
  const setup = challenge.mode === 'setup';
  const [secret, setSecret] = useState<MfaSecret | null>(null);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [signedInUser, setSignedInUser] = useState<User | null>(null);

  useEffect(() => {
    if (!setup) return;
    mfaApi
      .startChallengeSetup(challenge.challengeToken)
      .then(setSecret)
      .catch(() => onRestart(RESTART.MFA_CHALLENGE_EXPIRED));
  }, [setup, challenge.challengeToken, onRestart]);

  const ready = useRecovery ? code.replace(/[\s-]/g, '').length === 8 : code.length === 6;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await mfaApi.completeChallenge(challenge.challengeToken, code);
      if (result.recoveryCodes?.length) {
        setSignedInUser(result.user);
        setRecoveryCodes(result.recoveryCodes); // show them before opening the app
        setBusy(false);
        return;
      }
      onSignedIn(result.user);
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? '';
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (RESTART[msg]) return onRestart(RESTART[msg]);
      setError(
        status === 429
          ? 'Too many attempts. Wait a minute and try again.'
          : useRecovery
            ? "That recovery code didn't work. Each code works only once."
            : "That code didn't work. Enter the newest code from your app.",
      );
      setCode('');
      setBusy(false);
    }
  }

  if (recoveryCodes && signedInUser) {
    return (
      <div className="relative mt-8 flex flex-col gap-4 text-left">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#ecfdf5] text-[#059669]"><ShieldCheck size={18} /></span>
          <div>
            <h2 className="m-0 text-[17px] font-semibold text-slate-900">Two-step sign-in is on</h2>
            <p className="m-0 text-[13px] text-slate-500">Save these recovery codes</p>
          </div>
        </div>
        <p className="m-0 text-[13px] leading-relaxed text-slate-600">
          If you lose your phone, each code signs you in once. Keep them somewhere safe. You won't see them again.
        </p>
        <MfaRecoveryCodes codes={recoveryCodes} />
        <button type="button" className={cn(PRIMARY, 'mt-2')} onClick={() => onSignedIn(signedInUser)}>
          I've saved them, continue
          <ArrowRight size={17} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <form className="relative mt-8 flex flex-col gap-4 text-left" onSubmit={submit} noValidate>
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-[#eef2ff] text-[#4f6ef7]"><Smartphone size={18} /></span>
        <div className="min-w-0">
          <h2 className="m-0 text-[17px] font-semibold text-slate-900">{setup ? 'Set up two-step sign-in' : 'Two-step sign-in'}</h2>
          <p className="m-0 truncate text-[13px] text-slate-500">{email}</p>
        </div>
      </div>

      {setup ? (
        <>
          <p className="m-0 text-[13px] leading-relaxed text-slate-600">
            Your organisation requires an authenticator app. Scan this with Google Authenticator, Microsoft Authenticator or
            similar, then enter the 6-digit code it shows.
          </p>
          <div className="flex flex-col items-center gap-3">
            {secret ? <MfaQrCode value={secret.otpauthUrl} size={160} /> : <div className="size-44 animate-pulse rounded-xl bg-slate-100" />}
            {secret && (
              <details className="w-full text-[13px] text-slate-500">
                <summary className="cursor-pointer text-center">Can't scan? Enter a key instead</summary>
                <div className="mt-2"><MfaSecretKey secret={secret.secret} /></div>
              </details>
            )}
          </div>
        </>
      ) : (
        <p className="m-0 text-[13px] leading-relaxed text-slate-600">
          {useRecovery ? 'Enter one of the recovery codes you saved when you set this up.' : 'Enter the 6-digit code from your authenticator app.'}
        </p>
      )}

      <div>
        <label htmlFor="mfa-code" className="sr-only">{useRecovery ? 'Recovery code' : 'Authentication code'}</label>
        <MfaCodeInput value={code} onChange={setCode} allowRecovery={useRecovery} autoFocus={!setup} invalid={!!error} />
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-[#fef2f2]/90 px-3.5 py-2.5 text-[13px] text-[#b91c1c] ring-1 ring-[#fecaca]">
          <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      <button type="submit" className={PRIMARY} disabled={!ready || busy || (setup && !secret)}>
        {busy ? (
          <span className="size-5 animate-spin-fast rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
        ) : (
          <>
            {setup ? 'Turn on and sign in' : 'Verify'}
            <ArrowRight size={17} aria-hidden="true" />
          </>
        )}
      </button>

      <div className="flex items-center justify-between">
        <button type="button" className={cn(LINK, 'inline-flex items-center gap-1 text-slate-500')} onClick={() => onRestart()}>
          <ArrowLeft size={13} /> Back
        </button>
        {!setup && (
          <button
            type="button"
            className={LINK}
            onClick={() => {
              setUseRecovery((v) => !v);
              setCode('');
              setError(null);
            }}
          >
            {useRecovery ? 'Use authenticator code' : 'Use a recovery code'}
          </button>
        )}
      </div>
    </form>
  );
}
