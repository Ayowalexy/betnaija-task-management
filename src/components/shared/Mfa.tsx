import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download } from 'lucide-react';
import { cn } from '@/lib/cn';

/** QR code for an otpauth:// link, drawn locally (the secret never leaves the page). */
export function MfaQrCode({ value, size = 176 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => live && setSrc(url))
      .catch(() => live && setSrc(null));
    return () => {
      live = false;
    };
  }, [value, size]);
  return (
    <div className="rounded-xl border border-border-default bg-white p-2 shadow-(--shadow-sm)" style={{ width: size + 16, height: size + 16 }}>
      {src ? (
        <img src={src} width={size} height={size} alt="QR code to scan with your authenticator app" />
      ) : (
        <div className="size-full animate-pulse rounded-lg bg-bg-subtle" aria-hidden="true" />
      )}
    </div>
  );
}

/** The setup key in groups of four, with a copy button, for apps that can't scan. */
export function MfaSecretKey({ secret }: { secret: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border-default bg-bg-subtle py-1.5 pl-3 pr-1.5">
      <code className="flex-1 select-all break-all font-mono text-[13px] tracking-wider text-text-primary">
        {secret.match(/.{1,4}/g)?.join(' ')}
      </code>
      <button
        type="button"
        className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-text-secondary hover:bg-bg-muted hover:text-text-primary"
        onClick={() => {
          void navigator.clipboard?.writeText(secret);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        aria-label="Copy setup key"
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  );
}

interface MfaCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Accept recovery codes (letters and a dash) as well as 6 digits. */
  allowRecovery?: boolean;
  autoFocus?: boolean;
  invalid?: boolean;
  id?: string;
  className?: string;
}

/** One field for the 6-digit code; the phone's keypad and password managers both fill it. */
export function MfaCodeInput({ value, onChange, allowRecovery = false, autoFocus, invalid, id = 'mfa-code', className }: MfaCodeInputProps) {
  return (
    <input
      id={id}
      value={value}
      onChange={(e) => {
        const raw = e.target.value;
        onChange(allowRecovery ? raw.toUpperCase().replace(/[^A-Z0-9-\s]/g, '').slice(0, 11) : raw.replace(/\D/g, '').slice(0, 6));
      }}
      inputMode={allowRecovery ? 'text' : 'numeric'}
      autoComplete="one-time-code"
      autoFocus={autoFocus}
      spellCheck={false}
      placeholder={allowRecovery ? 'XXXX-XXXX' : '000000'}
      aria-invalid={invalid || undefined}
      className={cn(
        'h-12 w-full rounded-xl border bg-bg-elevated px-4 text-center font-mono text-xl tracking-[0.4em] text-text-primary outline-none transition-[border-color,box-shadow] duration-150 ease-ui placeholder:text-text-disabled placeholder:tracking-[0.4em] focus:ring-4',
        invalid ? 'border-error focus:border-error focus:ring-error/15' : 'border-border-default focus:border-primary focus:ring-primary/15',
        allowRecovery && 'tracking-[0.2em] placeholder:tracking-[0.2em]',
        className,
      )}
    />
  );
}

/** Shows freshly issued recovery codes once, with copy and download. */
export function MfaRecoveryCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join('\n');
  return (
    <div className="flex flex-col gap-3">
      <ol className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-1.5 rounded-xl border border-border-default bg-bg-subtle p-4 font-mono text-sm tracking-wider text-text-primary">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <div className="flex gap-2">
        <button
          type="button"
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border-default bg-bg-elevated px-3 text-xs font-medium text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
          onClick={() => {
            void navigator.clipboard?.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border-default bg-bg-elevated px-3 text-xs font-medium text-text-secondary hover:bg-bg-subtle hover:text-text-primary"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([`Bet9ja Ticket Management recovery codes\nEach code works once.\n\n${text}\n`], { type: 'text/plain' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'bet9ja-recovery-codes.txt';
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download size={13} /> Download
        </button>
      </div>
    </div>
  );
}
