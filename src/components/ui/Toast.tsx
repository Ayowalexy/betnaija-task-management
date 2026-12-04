import { cn } from '@/lib/cn';
import ReactDOM from 'react-dom';
import React from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import type { Toast } from '../../types/index.js';
import { useUIStore } from '../../store/uiStore.js';

/** Coloured left accent per toast type. */
const ACCENTS: Record<Toast['type'], string> = {
  success: 'border-l-3 border-l-success',
  error: 'border-l-3 border-l-error',
  warning: 'border-l-3 border-l-warning',
  info: 'border-l-3 border-l-info',
};

// ── ToastItem ──────────────────────────────────────────────

interface ToastItemProps {
  toast: Toast;
  onRemove: (id: string) => void;
}

export function ToastItem({ toast, onRemove }: ToastItemProps) {
  const [exiting, setExiting] = React.useState(false);

  const dismiss = React.useCallback(() => {
    setExiting(true);
    // Wait for exit animation before removing from state
    setTimeout(() => onRemove(toast.id), 200);
  }, [toast.id, onRemove]);

  // Auto-dismiss
  React.useEffect(() => {
    const duration = toast.duration ?? 4000;
    const timer = setTimeout(dismiss, duration);
    return () => clearTimeout(timer);
  }, [toast.duration, dismiss]);

  const toastCls = cn('flex items-start gap-3 p-4 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-lg) pointer-events-auto animate-toast-in', ACCENTS[toast.type], exiting && 'animate-toast-out');

  const iconMap: Record<Toast['type'], React.ReactElement> = {
    success: <CheckCircle size={18} className="text-success" />,
    error: <XCircle size={18} className="text-error" />,
    warning: <AlertTriangle size={18} className="text-warning" />,
    info: <Info size={18} className="text-info" />,
  };

  return (
    <div className={toastCls} role="alert" aria-live="polite">
      <span className="shrink-0 flex items-center justify-center w-5 h-5 mt-px" aria-hidden="true">
        {iconMap[toast.type]}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-text-primary leading-snug [word-break:break-word]">{toast.message}</p>
      </div>
      <button
        className="shrink-0 flex items-center justify-center w-6 h-6 bg-transparent border-0 rounded-sm text-text-tertiary cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary -mt-0.5"
        onClick={dismiss}
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
    </div>
  );
}

// ── ToastContainer ─────────────────────────────────────────

const MAX_VISIBLE = 3;

export function ToastContainer() {
  const toasts = useUIStore((s) => s.toasts);
  const removeToast = useUIStore((s) => s.removeToast);

  // Show at most MAX_VISIBLE, newest on top (rendered last = visually on top)
  const visible = toasts.slice(-MAX_VISIBLE);

  // Portaled to document.body (outside #root's stacking context, which the modal
  // backdrop also escapes into) so toasts always paint above an open modal.
  return ReactDOM.createPortal(
    <div className="fixed bottom-6 right-6 z-(--z-toast) flex flex-col gap-3 pointer-events-none w-90 max-w-[calc(100vw_-_var(--space-8))]" aria-label="Notifications" role="region">
      {visible.map((t) => (
        <ToastItem key={t.id} toast={t} onRemove={removeToast} />
      ))}
    </div>,
    document.body,
  );
}
