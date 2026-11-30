import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, ChevronRight, LogOut, Moon, ShieldCheck, Sun, UserRound } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/hooks/useTheme';
import { formatRole } from '@/lib/roles';
import { DEPARTMENTS } from '@/mocks/departments';

interface MenuLinkProps {
  icon: ReactNode;
  label: string;
  description: string;
  onSelect: () => void;
}

function MenuLink({ icon, label, description, onSelect }: MenuLinkProps): ReactElement {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className="group/item flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left outline-none transition-colors duration-100 ease-ui hover:bg-bg-subtle focus-visible:bg-bg-subtle"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-bg-subtle text-text-secondary transition-colors duration-100 ease-ui group-hover/item:bg-bg-elevated group-hover/item:text-primary group-focus-visible/item:bg-bg-elevated group-focus-visible/item:text-primary" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-text-primary">{label}</span>
        <span className="block truncate text-xs text-text-tertiary">{description}</span>
      </span>
      <ChevronRight size={14} className="text-text-disabled opacity-0 transition-opacity duration-100 ease-ui group-hover/item:opacity-100" aria-hidden="true" />
    </button>
  );
}

/** Avatar button in the top bar and its account menu. */
export function UserMenu(): ReactElement | null {
  const currentUser = useAuthStore((s) => s.currentUser);
  const logout = useAuthStore((s) => s.logout);
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    // move focus into the menu so keyboard users land on the first item
    panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  if (!currentUser) return null;
  const department = DEPARTMENTS.find((d) => d.id === currentUser.departmentId)?.name;
  const isAnalyst = currentUser.role === 'analyst';

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };
  const go = (path: string) => {
    close(false);
    navigate(path);
  };

  function onPanelKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const items = [...(panelRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') { setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus(); }
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          'flex cursor-pointer items-center gap-2.5 rounded-full border border-transparent py-1 pl-1 pr-1 transition-colors duration-100 ease-ui hover:border-border-default hover:bg-bg-subtle sm:pr-3',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
          open && 'border-border-default bg-bg-subtle',
        )}
      >
        <span className="relative">
          <span
            className="flex size-8 select-none items-center justify-center rounded-full text-xs font-semibold uppercase tracking-wide text-white"
            style={{ backgroundColor: currentUser.avatarColor }}
          >
            {currentUser.avatarInitials}
          </span>
          <span className="absolute -bottom-px -right-px size-2.5 rounded-full border-2 border-bg-elevated bg-success" aria-hidden="true" />
        </span>
        <span className="hidden min-w-0 text-left leading-tight sm:block">
          <span className="block max-w-36 truncate text-sm font-semibold text-text-primary">{currentUser.name}</span>
          <span className="block max-w-36 truncate text-xs text-text-tertiary">{formatRole(currentUser.role)}</span>
        </span>
        <ChevronDown size={14} className={cn('hidden text-text-tertiary transition-transform duration-150 ease-ui sm:block', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={panelRef}
          role="menu"
          aria-label="Account"
          onKeyDown={onPanelKeyDown}
          className="absolute right-0 top-[calc(100%+8px)] z-(--z-dropdown) w-76 origin-top-right animate-pop-in overflow-hidden rounded-xl border border-border-default bg-bg-elevated shadow-(--shadow-xl)"
        >
          {/* Identity */}
          <div className="relative overflow-hidden border-b border-b-border-subtle bg-[linear-gradient(135deg,var(--color-primary-subtle),transparent_70%)] p-4">
            <div className="flex items-center gap-3">
              <span
                className="flex size-11 shrink-0 select-none items-center justify-center rounded-full text-sm font-semibold uppercase text-white shadow-(--shadow-sm) ring-2 ring-bg-elevated"
                style={{ backgroundColor: currentUser.avatarColor }}
                aria-hidden="true"
              >
                {currentUser.avatarInitials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text-primary">{currentUser.name}</p>
                <p className="truncate text-xs text-text-secondary">{currentUser.email}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-bg-elevated px-2 py-0.5 text-[11px] font-medium text-primary ring-1 ring-primary/20">{formatRole(currentUser.role)}</span>
              <span className="rounded-full bg-bg-elevated px-2 py-0.5 text-[11px] font-medium text-text-secondary ring-1 ring-border-default">{department ?? 'Organisation-wide'}</span>
            </div>
          </div>

          {/* Links */}
          <div className="p-1.5">
            <MenuLink icon={<UserRound size={16} />} label="My profile" description="Name, avatar and details" onSelect={() => go('/profile')} />
            <MenuLink icon={<ShieldCheck size={16} />} label="Security" description="Password and sign-in" onSelect={() => go('/profile?tab=security')} />
            {!isAnalyst && (
              <MenuLink icon={<Bell size={16} />} label="Notification settings" description="Email, Teams and WhatsApp" onSelect={() => go('/profile?tab=notifications')} />
            )}
          </div>

          {/* Appearance */}
          <div className="flex items-center justify-between gap-3 border-t border-t-border-subtle px-4 py-3">
            <span className="text-xs font-medium text-text-secondary">Appearance</span>
            <div className="flex rounded-lg bg-bg-subtle p-0.5" role="group" aria-label="Theme">
              {(['light', 'dark'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="menuitemradio"
                  aria-checked={theme === t}
                  onClick={() => setTheme(t)}
                  className={cn(
                    'flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium capitalize text-text-tertiary outline-none transition-colors duration-100 ease-ui hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus',
                    theme === t && 'bg-bg-elevated text-text-primary shadow-(--shadow-xs)',
                  )}
                >
                  {t === 'light' ? <Sun size={13} aria-hidden="true" /> : <Moon size={13} aria-hidden="true" />}
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Sign out */}
          <div className="border-t border-t-border-subtle p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close(false);
                logout();
                navigate('/login', { replace: true });
              }}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-error outline-none transition-colors duration-100 ease-ui hover:bg-error-bg focus-visible:bg-error-bg"
            >
              <span className="flex size-8 items-center justify-center" aria-hidden="true"><LogOut size={16} /></span>
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
