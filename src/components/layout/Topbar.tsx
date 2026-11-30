import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Bell } from 'lucide-react';
import { UserMenu } from './UserMenu';
import { useAuthStore } from '../../store/authStore';
import { useUIStore } from '../../store/uiStore';
import { NOTIFICATIONS } from '../../mocks/notifications';

interface TopbarProps {
  title?: string;
}

export function Topbar({ title }: TopbarProps): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const setSidebarMobileOpen = useUIStore((s) => s.setSidebarMobileOpen);
  const navigate = useNavigate();

  const unreadNotifs = useMemo(() => {
    if (!currentUser) return 0;
    return NOTIFICATIONS.filter(
      (n) => n.userId === currentUser.id && !n.isRead,
    ).length;
  }, [currentUser]);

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

        <UserMenu />
      </div>
    </header>
  );
}
