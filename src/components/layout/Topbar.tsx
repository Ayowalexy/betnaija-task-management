import { cn } from '@/lib/cn';
import { useState, useEffect, useRef, useMemo } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Sun, Moon, Bell, User, LogOut } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useUIStore } from '../../store/uiStore';
import { useTheme } from '../../hooks/useTheme';
import { NOTIFICATIONS } from '../../mocks/notifications';

interface TopbarProps {
  title?: string;
}

export function Topbar({ title }: TopbarProps): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const logout = useAuthStore((s) => s.logout);
  const setSidebarMobileOpen = useUIStore((s) => s.setSidebarMobileOpen);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const unreadNotifs = useMemo(() => {
    if (!currentUser) return 0;
    return NOTIFICATIONS.filter(
      (n) => n.userId === currentUser.id && !n.isRead,
    ).length;
  }, [currentUser]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    function handleClick(e: MouseEvent): void {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [dropdownOpen]);

  // Close dropdown on Escape
  useEffect(() => {
    if (!dropdownOpen) return;
    function handleKey(e: KeyboardEvent): void {
      if (e.key === 'Escape') setDropdownOpen(false);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [dropdownOpen]);

  const handleLogout = (): void => {
    setDropdownOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  const handleProfile = (): void => {
    setDropdownOpen(false);
    navigate('/profile');
  };

  const displayTitle = title ?? document.title;

  return (
    <header className="sticky top-0 z-(--z-sticky) flex items-center gap-4 py-0 px-6 h-16 bg-bg-elevated border-b border-b-border-default shrink-0" role="banner">
      {/* Mobile hamburger */}
      <button
        type="button"
        className="hidden items-center justify-center w-9 h-9 border-0 rounded-md bg-transparent text-text-secondary cursor-pointer shrink-0 transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:outline-offset-2 [@media(max-width:768px)]:flex"
        onClick={() => setSidebarMobileOpen(true)}
        aria-label="Open navigation"
      >
        <Menu size={20} />
      </button>

      {/* Page title */}
      <h1 className="flex-1 text-lg font-semibold text-text-primary whitespace-nowrap overflow-hidden text-ellipsis leading-tight m-0">{displayTitle}</h1>

      {/* Right controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Theme toggle */}
        <button
          type="button"
          className="relative flex items-center justify-center w-9 h-9 border-0 rounded-md bg-transparent text-text-secondary cursor-pointer transition-colors duration-100 ease-ui shrink-0 hover:bg-bg-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:outline-offset-2"
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          title={theme === 'light' ? 'Dark mode' : 'Light mode'}
        >
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        {/* Notification bell (analysts are insights-only: no notifications) */}
        {currentUser?.role !== 'analyst' && (
        <button
          type="button"
          className="relative flex items-center justify-center w-9 h-9 border-0 rounded-md bg-transparent text-text-secondary cursor-pointer transition-colors duration-100 ease-ui shrink-0 hover:bg-bg-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:outline-offset-2"
          onClick={() => navigate('/notifications')}
          aria-label={`Notifications${unreadNotifs > 0 ? `, ${unreadNotifs} unread` : ''}`}
          title="Notifications"
        >
          <Bell size={18} />
          {unreadNotifs > 0 && (
            <span className="absolute top-1 right-1 min-w-4 h-4 py-0 px-[3px] rounded-full bg-error text-white text-[9px] font-bold leading-[16px] flex items-center justify-center pointer-events-none" aria-hidden="true">
              {unreadNotifs > 99 ? '99+' : unreadNotifs}
            </span>
          )}
        </button>
        )}

        {/* User avatar + dropdown */}
        {currentUser && (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              className="flex items-center justify-center w-9 h-9 border-2 border-transparent rounded-full bg-transparent cursor-pointer p-0 transition-colors duration-100 ease-ui shrink-0 hover:border-primary focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:outline-offset-2"
              onClick={() => setDropdownOpen((o) => !o)}
              aria-label="User menu"
              aria-expanded={dropdownOpen}
              aria-haspopup="menu"
            >
              <span
                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold text-white uppercase tracking-wide select-none pointer-events-none"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {currentUser.avatarInitials}
              </span>
            </button>

            {dropdownOpen && (
              <div className="absolute top-[calc(100%_+_var(--space-2))] right-0 min-w-45 bg-bg-overlay border border-border-default rounded-lg shadow-(--shadow-lg) z-(--z-dropdown) overflow-hidden animate-pop-in" role="menu">
                <button
                  type="button"
                  className="flex items-center gap-2 w-full py-2 px-4 border-0 bg-transparent text-text-primary text-sm font-sans font-medium cursor-pointer text-left transition-colors duration-100 ease-ui h-10 hover:bg-bg-subtle"
                  onClick={handleProfile}
                  role="menuitem"
                >
                  <User size={16} aria-hidden="true" />
                  My Profile
                </button>
                <div className="h-px bg-border-default my-1 mx-0" role="separator" />
                <button
                  type="button"
                  className={cn('flex items-center gap-2 w-full py-2 px-4 border-0 bg-transparent text-text-primary text-sm font-sans font-medium cursor-pointer text-left transition-colors duration-100 ease-ui h-10 hover:bg-bg-subtle', 'text-error hover:bg-error-bg')}
                  onClick={handleLogout}
                  role="menuitem"
                >
                  <LogOut size={16} aria-hidden="true" />
                  Logout
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
