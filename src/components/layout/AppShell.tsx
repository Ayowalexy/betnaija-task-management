import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { ANALYST_ROUTE_PREFIXES } from '@/lib/roles';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell(): ReactElement {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isInitializing = useAuthStore((s) => s.isInitializing);
  const signOutReason = useAuthStore((s) => s.signOutReason);
  const theme = useAuthStore((s) => s.theme);
  const role = useAuthStore((s) => s.currentUser?.role);
  const { pathname } = useLocation();

  // Apply theme class to <html> element whenever theme changes
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  if (isInitializing) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg-base">
        <span className="text-sm text-text-secondary">Loading…</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Disabled accounts / sessions ended from another device get an explanation on the login page.
    return <Navigate to={signOutReason && signOutReason !== 'expired' ? `/login?reason=${signOutReason}` : '/login'} replace />;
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
