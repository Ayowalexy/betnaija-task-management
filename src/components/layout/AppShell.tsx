import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { ANALYST_ROUTE_PREFIXES } from '@/lib/roles';
import { useUserStore } from '@/store/userStore';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell(): ReactElement {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isFirstLogin = useAuthStore((s) => s.isFirstLogin);
  const theme = useAuthStore((s) => s.theme);
  const role = useAuthStore((s) => s.currentUser?.role);
  const currentUserId = useAuthStore((s) => s.currentUser?.id);
  const logout = useAuthStore((s) => s.logout);
  // Live access check: if an admin disables or removes this account, the session ends.
  const accountStatus = useUserStore((s) => s.users.find((u) => u.id === currentUserId)?.status);
  const accessRevoked = !!currentUserId && !!accountStatus && accountStatus !== 'active';

  useEffect(() => {
    if (accessRevoked) logout();
  }, [accessRevoked, logout]);
  const { pathname } = useLocation();

  // Apply theme class to <html> element whenever theme changes
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  if (accessRevoked) {
    return <Navigate to="/login?reason=disabled" replace />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (isFirstLogin) {
    return <Navigate to="/reset-password" replace />;
  }

  // Analysts only see insights & reports — anything else (tickets, chat, …) bounces home.
  if (role === 'analyst' && !ANALYST_ROUTE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-bg-base">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Topbar />
        <div className="flex-1 overflow-y-auto overflow-x-hidden bg-bg-base">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
