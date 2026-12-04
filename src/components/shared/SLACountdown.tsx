import { cn } from '@/lib/cn';
import type { ReactElement } from 'react';
import { useSLACountdown } from '../../hooks/useSLACountdown';
import type { SLAStatus } from '../../types/index';

/** Per-status colours for each part of the countdown (critical also pulses). */
const STATUS_CLASSES: Record<SLAStatus, { pill: string; fill: string; time: string; dot: string }> = {
  safe: { pill: 'bg-sla-safe-bg text-success-text', fill: 'bg-sla-safe', time: 'text-success-text', dot: 'bg-sla-safe' },
  warning: { pill: 'bg-sla-warning-bg text-warning-text', fill: 'bg-sla-warning', time: 'text-warning-text', dot: 'bg-sla-warning' },
  critical: {
    pill: 'bg-sla-critical-bg text-priority-high-text animate-sla-pulse',
    fill: 'bg-sla-critical animate-sla-pulse',
    time: 'text-priority-high-text',
    dot: 'bg-sla-critical animate-sla-pulse',
  },
  breached: { pill: 'bg-sla-breached-bg text-error-text', fill: 'bg-sla-breached', time: 'text-error-text', dot: 'bg-sla-breached' },
};

interface SLACountdownProps {
  // Option A: pass a deadline ISO string (plus createdAt for real progress)
  deadline?: string | null;
  // Option B: pass createdAt + duration
  createdAt?: string;
  slaDurationMs?: number;
  variant?: 'pill' | 'bar';
}

export function SLACountdown({
  deadline,
  createdAt,
  slaDurationMs,
  variant = 'pill',
}: SLACountdownProps): ReactElement | null {
  // A deadline alone isn't enough to know how much of the window has elapsed — we need
  // the actual start time too, otherwise "elapsed" and "duration" both drift with the
  // clock and cancel out, permanently reporting ~0% elapsed.
  let resolvedCreatedAt: string;
  let resolvedDurationMs: number;
  if (deadline && createdAt) {
    resolvedCreatedAt = createdAt;
    resolvedDurationMs = Math.max(0, new Date(deadline).getTime() - new Date(createdAt).getTime());
  } else if (createdAt) {
    resolvedCreatedAt = createdAt;
    resolvedDurationMs = slaDurationMs ?? 0;
  } else if (deadline) {
    // No createdAt available — can't show real progress, so just count down to the deadline.
    resolvedCreatedAt = new Date().toISOString();
    resolvedDurationMs = Math.max(0, new Date(deadline).getTime() - Date.now());
  } else {
    resolvedCreatedAt = '';
    resolvedDurationMs = 0;
  }

  const { timeRemaining, percentElapsed, status } = useSLACountdown(
    resolvedCreatedAt,
    resolvedDurationMs,
  );
  const tone = STATUS_CLASSES[status];

  if (!resolvedCreatedAt) return null;

  if (variant === 'bar') {
    const fillWidth = `${Math.min(100, percentElapsed).toFixed(1)}%`;
    return (
      <div className="flex flex-col gap-1 w-full">
        <div className="w-full h-2 bg-bg-muted rounded-full overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-[width,background-color] duration-500 ease-ui', tone.fill)}
            style={{ width: fillWidth }}
            role="progressbar"
            aria-valuenow={Math.round(percentElapsed)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`SLA ${percentElapsed.toFixed(0)}% elapsed`}
          />
        </div>
        <div className="flex justify-between items-center gap-2">
          <span className="text-xs text-text-tertiary">SLA</span>
          <span className={cn('text-xs font-semibold', tone.time)}>
            {timeRemaining}
          </span>
        </div>
      </div>
    );
  }

  return (
    <span className={cn('inline-flex items-center gap-1 py-0.5 px-2 rounded-full text-xs font-semibold whitespace-nowrap leading-none h-5.5', tone.pill)} title={`SLA: ${timeRemaining}`}>
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', tone.dot)} aria-hidden="true" />
      {status === 'breached' ? 'BREACHED' : timeRemaining}
    </span>
  );
}
