import React from 'react';
import ReactDOM from 'react-dom';
import styles from './Dropdown.module.css';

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

  const menuCls = [styles.menu, open && pos ? styles.menuOpen : ''].filter(Boolean).join(' ');

  return (
    <div ref={wrapperRef} className={styles.wrapper}>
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
              className={[
                styles.item,
                item.variant === 'danger' ? styles.itemDanger : '',
                item.disabled ? styles.itemDisabled : '',
              ]
                .filter(Boolean)
                .join(' ')}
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
                <span className={styles.itemIcon} aria-hidden="true">
                  {item.icon}
                </span>
              )}
              {item.label}
            </button>
            {item.dividerAfter && <div className={styles.divider} role="separator" />}
          </React.Fragment>
        ))}
      </div>,
      document.body,
      )}
    </div>
  );
}
