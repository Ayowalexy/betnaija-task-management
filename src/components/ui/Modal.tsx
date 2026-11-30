import { cn } from '@/lib/cn';
import React from 'react';
import ReactDOM from 'react-dom';
import { X } from 'lucide-react';

const SIZES = {
  sm: 'max-w-100',
  md: 'max-w-135',
  lg: 'max-w-180',
  xl: 'max-w-240',
} as const;

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeOnBackdrop?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  size = 'md',
  children,
  footer,
  closeOnBackdrop = true,
}: ModalProps) {
  const modalRef = React.useRef<HTMLDivElement>(null);

  // Focus first focusable element when modal opens
  React.useEffect(() => {
    if (!isOpen) return;
    const el = modalRef.current;
    if (!el) return;
    const focusable = el.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    focusable[0]?.focus();
  }, [isOpen]);

  // Escape key closes modal
  React.useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent body scroll
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  function handleBackdropClick(e: React.MouseEvent<HTMLDivElement>) {
    if (closeOnBackdrop && e.target === e.currentTarget) onClose();
  }

  const modalCls = cn('relative bg-bg-elevated border border-border-default rounded-xl shadow-(--shadow-xl) flex flex-col max-h-[calc(100vh_-_var(--space-8))] w-full animate-modal-in outline-none', SIZES[size]);

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) bg-[rgb(0_0_0/0.5)] backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'modal-title' : undefined}
    >
      <div ref={modalRef} className={modalCls} tabIndex={-1}>
        {title && (
          <div className="flex items-center justify-between py-5 px-6 border-b border-b-border-default shrink-0">
            <h2 id="modal-title" className="text-lg font-semibold text-text-primary leading-tight m-0">
              {title}
            </h2>
            <button
              className="flex items-center justify-center w-8 h-8 bg-transparent border-0 rounded-md text-text-tertiary cursor-pointer transition-colors duration-100 ease-ui shrink-0 hover:bg-bg-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:outline-offset-2"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        )}
        {!title && (
          <button
            className="flex items-center justify-center w-8 h-8 bg-transparent border-0 rounded-md text-text-tertiary cursor-pointer transition-colors duration-100 ease-ui shrink-0 hover:bg-bg-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:outline-offset-2 absolute top-4 right-4"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        )}
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="flex items-center justify-end gap-3 py-4 px-6 border-t border-t-border-default shrink-0">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
