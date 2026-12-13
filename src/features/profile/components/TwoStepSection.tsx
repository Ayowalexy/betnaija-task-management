import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { format } from 'date-fns';
import { KeyRound, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react';
import { Badge, Button, Modal } from '@/components/ui/index';
import { MfaCodeInput, MfaQrCode, MfaRecoveryCodes, MfaSecretKey } from '@/components/shared/Mfa';
import { useToast } from '@/hooks/useToast';
import { mfaApi } from '@/services/mfa';
import type { MfaSecret, MfaStatus } from '@/services/mfa';
import { SettingsSection } from './SettingsSection';

type Dialog =
  | { kind: 'setup'; secret: MfaSecret }
  | { kind: 'codes'; codes: string[]; title: string }
  | { kind: 'disable' }
  | { kind: 'regenerate' }
  | null;

/** Turn the authenticator app on or off, and manage recovery codes. */
export function TwoStepSection(): ReactElement {
  const { toast } = useToast();
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [pending, setPending] = useState<'setup' | 'enable' | 'disable' | 'regenerate' | null>(null);
  const refresh = useCallback(() => void mfaApi.status().then(setStatus), []);
  useEffect(refresh, [refresh]);
  /** Same shape as the API build's mutations, so the rest of the component is shared. */
  const mutation = <A extends unknown[], R>(key: NonNullable<typeof pending>, fn: (...a: A) => Promise<R>) => ({
    isPending: pending === key,
    mutateAsync: async (...a: A): Promise<R> => {
      setPending(key);
      try {
        return await fn(...a);
      } finally {
        setPending(null);
        refresh();
      }
    },
  });
  const startSetup = mutation('setup', () => mfaApi.startSetup());
  const enable = mutation('enable', (c: string) => mfaApi.enable(c));
  const disable = mutation('disable', (c: string) => mfaApi.disable(c));
  const regenerate = mutation('regenerate', (c: string) => mfaApi.regenerateRecoveryCodes(c));
  const [dialog, setDialog] = useState<Dialog>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);

  const open = (d: Dialog) => {
    setCode('');
    setError(null);
    setUseRecovery(false);
    setDialog(d);
  };

  async function begin() {
    try {
      open({ kind: 'setup', secret: await startSetup.mutateAsync() });
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Could not start the set-up.' });
    }
  }

  async function confirmSetup() {
    setError(null);
    try {
      const { recoveryCodes } = await enable.mutateAsync(code);
      toast({ type: 'success', message: 'Two-step sign-in is on.' });
      open({ kind: 'codes', codes: recoveryCodes, title: 'Save your recovery codes' });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn't match.");
      setCode('');
    }
  }

  async function confirmDisable() {
    setError(null);
    try {
      await disable.mutateAsync(code);
      toast({ type: 'success', message: 'Two-step sign-in is off.' });
      setDialog(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn't match.");
      setCode('');
    }
  }

  async function confirmRegenerate() {
    setError(null);
    try {
      const { recoveryCodes } = await regenerate.mutateAsync(code);
      open({ kind: 'codes', codes: recoveryCodes, title: 'New recovery codes' });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code didn't match.");
      setCode('');
    }
  }

  const codeReady = useRecovery ? code.replace(/[\s-]/g, '').length === 8 : code.length === 6;
  const codePrompt = (verb: string) => (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-text-secondary">
        {useRecovery ? `Enter a recovery code to ${verb}.` : `Enter the 6-digit code from your authenticator app to ${verb}.`}
      </p>
      <MfaCodeInput value={code} onChange={setCode} allowRecovery={useRecovery} autoFocus invalid={!!error} />
      {error && <p role="alert" className="m-0 rounded-md bg-error-bg px-3 py-2 text-sm text-error">{error}</p>}
      <button
        type="button"
        className="cursor-pointer self-start border-0 bg-transparent p-0 text-xs font-medium text-primary hover:underline"
        onClick={() => {
          setUseRecovery((v) => !v);
          setCode('');
          setError(null);
        }}
      >
        {useRecovery ? 'Use an authenticator code instead' : "Don't have your phone? Use a recovery code"}
      </button>
    </div>
  );

  return (
    <>
      <SettingsSection
        title="Two-step sign-in"
        description="Ask for a code from an authenticator app on your phone, as well as your password, whenever you sign in."
        footer={
          status && (
            status.enabled ? (
              <>
                <Button variant="ghost" size="sm" leftIcon={<KeyRound size={14} />} onClick={() => open({ kind: 'regenerate' })}>
                  New recovery codes
                </Button>
                {!status.required && (
                  <Button variant="outline" size="sm" leftIcon={<ShieldOff size={14} />} onClick={() => open({ kind: 'disable' })}>
                    Turn off
                  </Button>
                )}
              </>
            ) : (
              <Button size="sm" leftIcon={<ShieldCheck size={14} />} onClick={() => void begin()} loading={startSetup.isPending}>
                Turn on
              </Button>
            )
          )
        }
      >
        {!status ? (
          <div className="h-14 animate-pulse rounded-lg bg-bg-subtle" aria-label="Loading" />
        ) : (
          <div className="flex items-start gap-4">
            <span className={status.enabled ? 'flex size-10 shrink-0 items-center justify-center rounded-xl bg-success-bg text-success' : 'flex size-10 shrink-0 items-center justify-center rounded-xl bg-bg-subtle text-text-tertiary'}>
              <Smartphone size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-text-primary">Authenticator app</span>
                {status.enabled ? <Badge variant="success" size="sm">On</Badge> : <Badge variant="default" size="sm">Off</Badge>}
                {status.required && <Badge variant="info" size="sm">Required by your organisation</Badge>}
              </div>
              <p className="mt-1 text-sm text-text-secondary">
                {status.enabled
                  ? `Turned on ${status.enabledAt ? format(new Date(status.enabledAt), 'd MMM yyyy') : ''}. ${status.recoveryCodesLeft} of 10 recovery codes left.`
                  : status.required
                    ? "Your organisation requires it. You'll be asked to set it up the next time you sign in, or turn it on now."
                    : 'Works with Google Authenticator, Microsoft Authenticator, 1Password and similar apps.'}
              </p>
              {status.enabled && status.recoveryCodesLeft <= 3 && (
                <p className="mt-2 rounded-md bg-warning-bg px-3 py-2 text-xs text-warning-text">
                  You're running low on recovery codes. Create new ones so you can still sign in if you lose your phone.
                </p>
              )}
            </div>
          </div>
        )}
      </SettingsSection>

      <Modal
        isOpen={dialog?.kind === 'setup'}
        onClose={() => !enable.isPending && setDialog(null)}
        title="Set up your authenticator app"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)} disabled={enable.isPending}>Cancel</Button>
            <Button onClick={() => void confirmSetup()} loading={enable.isPending} disabled={code.length !== 6}>Turn on</Button>
          </>
        }
      >
        {dialog?.kind === 'setup' && (
          <div className="flex flex-col gap-4">
            <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-sm text-text-secondary">
              <li>Open your authenticator app and add an account.</li>
              <li>Scan this code, or enter the key below.</li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
            <div className="flex justify-center"><MfaQrCode value={dialog.secret.otpauthUrl} /></div>
            <MfaSecretKey secret={dialog.secret.secret} />
            <MfaCodeInput value={code} onChange={setCode} invalid={!!error} />
            {error && <p role="alert" className="m-0 rounded-md bg-error-bg px-3 py-2 text-sm text-error">{error}</p>}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={dialog?.kind === 'codes'}
        onClose={() => setDialog(null)}
        title={dialog?.kind === 'codes' ? dialog.title : ''}
        size="sm"
        footer={<Button onClick={() => setDialog(null)}>I've saved them</Button>}
      >
        {dialog?.kind === 'codes' && (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-sm text-text-secondary">
              If you lose your phone, each code signs you in once. Keep them somewhere safe. You won't see them again, and any
              older codes no longer work.
            </p>
            <MfaRecoveryCodes codes={dialog.codes} />
          </div>
        )}
      </Modal>

      <Modal
        isOpen={dialog?.kind === 'disable'}
        onClose={() => !disable.isPending && setDialog(null)}
        title="Turn off two-step sign-in?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)} disabled={disable.isPending}>Cancel</Button>
            <Button variant="danger" onClick={() => void confirmDisable()} loading={disable.isPending} disabled={!codeReady}>Turn off</Button>
          </>
        }
      >
        {codePrompt('turn it off')}
      </Modal>

      <Modal
        isOpen={dialog?.kind === 'regenerate'}
        onClose={() => !regenerate.isPending && setDialog(null)}
        title="Create new recovery codes?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)} disabled={regenerate.isPending}>Cancel</Button>
            <Button onClick={() => void confirmRegenerate()} loading={regenerate.isPending} disabled={!codeReady}>Create codes</Button>
          </>
        }
      >
        {codePrompt('replace your recovery codes. Your old codes stop working')}
      </Modal>
    </>
  );
}
