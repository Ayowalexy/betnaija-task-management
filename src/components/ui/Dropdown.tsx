import { cn } from '@/lib/cn';
import React from 'react';
import ReactDOM from 'react-dom';

const MENU_GAP = 4;
const VIEWPORT_MARGIN = 8;

interface DropdownItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: 'default' | 'danger';
  disabled?: boolean;
  dividerAfter?: boolean;
}

interface DropdownProps {
  trigger: React.ReactElement;
  items: DropdownItem[];
  align?: 'left' | 'right';
}

export function Dropdown({ trigger, items, align = 'left' }: DropdownProps) {
  const [open, setOpen] = React.useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState<{ top: number; left: number } | null>(null);

  const toggle = React.useCallback(() => setOpen((prev) => !prev), []);

  const close = React.useCallback(() => setOpen(false), []);

  // Close on outside click
  React.useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (wrapperRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open, close]);

  // Close on Escape
  React.useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') close();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, close]);

  // The menu is portalled to <body> with fixed positioning so it is never clipped by a
  // scrolling/overflow container (e.g. the row-actions menu inside a DataTable). It opens
  // upward when there isn't room below the trigger.
  React.useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    function place() {
      const trigger = wrapperRef.current?.getBoundingClientRect();
      const menu = menuRef.current;
      if (!trigger || !menu) return;
      const { offsetWidth: w, offsetHeight: h } = menu;
      let left = align === 'right' ? trigger.right - w : trigger.left;
      left = Math.min(Math.max(VIEWPORT_MARGIN, left), window.innerWidth - w - VIEWPORT_MARGIN);
      const below = trigger.bottom + MENU_GAP;
      const fitsBelow = below + h <= window.innerHeight - VIEWPORT_MARGIN;
      const top = fitsBelow ? below : Math.max(VIEWPORT_MARGIN, trigger.top - MENU_GAP - h);
      setPos({ top, left });
    }
    place();
    // Close rather than chase the trigger when the page scrolls or resizes.
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open, align, close]);

  const menuCls = cn('absolute top-[calc(100%_+_var(--space-1))] z-(--z-dropdown) bg-bg-elevated border border-border-default rounded-md shadow-(--shadow-lg) min-w-45 py-1 px-0 opacity-0 -translate-y-1.5 scale-97 transition-[opacity,transform,translate,scale,rotate] duration-150 ease-ui pointer-events-none', open && pos && 'opacity-100 translate-y-0 scale-100 pointer-events-auto');

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      {React.cloneElement(trigger as React.ReactElement<Record<string, unknown>>, {
        onClick: toggle,
        'aria-expanded': open,
        'aria-haspopup': 'true' as const,
      })}
      {open && ReactDOM.createPortal(
      <div
        ref={menuRef}
        className={menuCls}
        role="menu"
        style={{ position: 'fixed', top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden' }}
      >
        {items.map((item, idx) => (
          <React.Fragment key={idx}>
            <button
              className={cn('flex items-center gap-2 w-full py-2 px-3 font-sans text-sm font-normal text-text-primary bg-transparent border-0 cursor-pointer text-left transition-colors duration-100 ease-ui leading-snug enabled:hover:bg-bg-subtle', item.variant === 'danger' && 'text-error enabled:hover:bg-error-bg enabled:hover:text-error', item.disabled && 'cursor-not-allowed text-text-disabled')}
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                if (!item.disabled) {
                  item.onClick();
                  close();
                }
              }}
            >
              {item.icon && (
                <span className="flex items-center shrink-0 text-current opacity-70" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              {item.label}
            </button>
            {item.dividerAfter && <div className="h-px bg-border-default my-1 mx-0" role="separator" />}
          </React.Fragment>
        ))}
      </div>,
      document.body,
      )}
    </div>
  );
}
