import { cn } from '@/lib/cn';
import { useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Ticket,
  Building2,
  Users,
  BarChart3,
  MessageSquare,
  Bell,
  Settings,
  Calendar,
  Plus,
  Wrench,
  ClipboardList,
  User,
  ChevronLeft,
  ChevronRight,
  LogOut,
  ScrollText,
  FileBarChart2,
  LineChart,
} from 'lucide-react';
import type { ReactNode, ReactElement } from 'react';
import { formatRole } from '@/lib/roles';
import { useAuthStore } from '../../store/authStore';
import { useUIStore } from '../../store/uiStore';
import { NOTIFICATIONS } from '../../mocks/notifications';
import { CONVERSATIONS } from '../../mocks/chat';
import logo from '../../assets/logo.png';

// ── Types ──────────────────────────────────────────────────────────────────

interface NavEntry {
  label: string;
  to: string;
  icon: ReactNode;
  badge?: number;
}

type NavStructure = Array<NavEntry | 'divider'>;

// ── Main component ─────────────────────────────────────────────────────────

export function Sidebar(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const logout = useAuthStore((s) => s.logout);
  const { sidebarCollapsed, sidebarMobileOpen, toggleSidebar, setSidebarMobileOpen } = useUIStore();
  const navigate = useNavigate();

  // Unread notification count for current user
  const unreadNotifs = useMemo(() => {
    if (!currentUser) return 0;
    return NOTIFICATIONS.filter(
      (n) => n.userId === currentUser.id && !n.isRead,
    ).length;
  }, [currentUser]);

  // Unread chat count: messages in conversations where current user is a participant
  // and current user hasn't read the last message (not sent by them)
  const unreadChats = useMemo(() => {
    if (!currentUser) return 0;
    return CONVERSATIONS.filter((conv) => {
      if (!conv.participantIds.includes(currentUser.id)) return false;
      const msgs = conv.messages;
      if (msgs.length === 0) return false;
      const unread = msgs.filter(
        (m) => m.senderId !== currentUser.id && !m.readBy.includes(currentUser.id),
      );
      return unread.length > 0;
    }).length;
  }, [currentUser]);

  const navItems = useMemo((): NavStructure => {
    const role = currentUser?.role;
    if (role === 'analyst') {
      return [
        { label: 'Insights', to: '/dashboard', icon: <LineChart size={18} /> },
        { label: 'Reports', to: '/reports', icon: <FileBarChart2 size={18} /> },
        'divider',
        { label: 'Profile', to: '/profile', icon: <User size={18} /> },
      ];
    }
    if (role === 'root_admin') {
      return [
        { label: 'Dashboard', to: '/dashboard', icon: <LayoutDashboard size={18} /> },
        { label: 'All Tickets', to: '/tickets', icon: <Ticket size={18} /> },
        { label: 'Departments', to: '/departments', icon: <Building2 size={18} /> },
        { label: 'Utility', to: '/utilities', icon: <Wrench size={18} /> },
        { label: 'Utility Request', to: '/utility-requests', icon: <ClipboardList size={18} /> },
        { label: 'Users', to: '/users', icon: <Users size={18} /> },
        { label: 'Roster', to: '/roster', icon: <Calendar size={18} /> },
        { label: 'Analytics', to: '/analytics', icon: <BarChart3 size={18} /> },
        { label: 'Audit Log', to: '/audit-logs', icon: <ScrollText size={18} /> },
        { label: 'Chat', to: '/chat', icon: <MessageSquare size={18} />, badge: unreadChats },
        { label: 'Notifications', to: '/notifications', icon: <Bell size={18} />, badge: unreadNotifs },
        'divider',
        { label: 'Settings', to: '/settings', icon: <Settings size={18} /> },
      ];
    }
    if (role === 'dept_head') {
      return [
        { label: 'Dashboard', to: '/dashboard', icon: <LayoutDashboard size={18} /> },
        { label: 'Dept Tickets', to: '/tickets', icon: <Ticket size={18} /> },
        { label: 'Utility Request', to: '/utility-requests', icon: <ClipboardList size={18} /> },
        { label: 'Team Roster', to: '/roster', icon: <Calendar size={18} /> },
        { label: 'Department Utilities', to: '/department-utilities', icon: <Wrench size={18} /> },
        { label: 'Team Members', to: '/team', icon: <Users size={18} /> },
        { label: 'Analytics', to: '/analytics', icon: <BarChart3 size={18} /> },
        { label: 'Chat', to: '/chat', icon: <MessageSquare size={18} />, badge: unreadChats },
        { label: 'Notifications', to: '/notifications', icon: <Bell size={18} />, badge: unreadNotifs },
        'divider',
        { label: 'Profile', to: '/profile', icon: <User size={18} /> },
      ];
    }
    // team_member (default)
    return [
      { label: 'My Dashboard', to: '/dashboard', icon: <LayoutDashboard size={18} /> },
      { label: 'My Tickets', to: '/tickets', icon: <Ticket size={18} /> },
      { label: 'Create Ticket', to: '/tickets/new', icon: <Plus size={18} /> },
      { label: 'Utility Request', to: '/utility-requests', icon: <ClipboardList size={18} /> },
      { label: 'My Roster', to: '/roster', icon: <Calendar size={18} /> },
      { label: 'Chat', to: '/chat', icon: <MessageSquare size={18} />, badge: unreadChats },
      { label: 'Notifications', to: '/notifications', icon: <Bell size={18} />, badge: unreadNotifs },
      'divider',
      { label: 'Profile', to: '/profile', icon: <User size={18} /> },
    ];
  }, [currentUser?.role, unreadChats, unreadNotifs]);

  const handleLogout = (): void => {
    logout();
    navigate('/login', { replace: true });
  };

  const closeMobile = (): void => setSidebarMobileOpen(false);


  // We detect mobile via CSS, but for JS-driven overlay we use the store
  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={cn('fixed inset-0 z-[calc(var(--z-overlay)-1)] hidden bg-black/40', sidebarMobileOpen && 'block')}
        onClick={closeMobile}
        aria-hidden="true"
      />

      <aside
        data-collapsed={sidebarCollapsed}
        className="group/sidebar relative flex h-full w-(--sidebar-width) shrink-0 flex-col overflow-hidden border-r border-r-sidebar-border bg-sidebar-bg transition-[width] duration-220 ease-in-out data-[collapsed=true]:w-(--sidebar-collapsed-width)"
        aria-label="Main navigation"
      >
        {/* Logo */}
        <div className="flex items-center gap-3 py-5 px-4 border-b border-b-sidebar-border shrink-0 min-h-16 overflow-hidden">
          <img src={logo} alt="Bet9ja" className="h-11.5 w-auto object-contain shrink-0 opacity-100 transition-[opacity,width] duration-220 ease-in-out group-data-[collapsed=true]/sidebar:h-7" />
        </div>

        {/* Collapse toggle */}
        <button
          type="button"
          className="absolute top-4 -right-3 flex items-center justify-center w-6 h-6 rounded-full border border-sidebar-border bg-sidebar-bg text-sidebar-icon cursor-pointer z-(--z-raised) transition-colors duration-100 ease-ui shrink-0 hover:bg-sidebar-item-hover hover:text-text-primary hover:border-border-strong focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:outline-offset-2"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={sidebarCollapsed ? 'Expand' : 'Collapse'}
        >
          {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2 flex flex-col gap-1 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-border-default [&::-webkit-scrollbar-thumb]:rounded-full" aria-label="Primary">
          {navItems.map((item, idx) => {
            if (item === 'divider') {
              return <div key={`divider-${idx}`} className="h-px bg-sidebar-border my-2 mx-1 shrink-0" role="separator" />;
            }
            const hasBadge = typeof item.badge === 'number' && item.badge > 0;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/dashboard'}
                className="group/nav relative flex min-h-10 items-center gap-3 overflow-hidden whitespace-nowrap rounded-md px-3 py-2 font-sans text-sm font-medium text-sidebar-text no-underline transition-colors duration-100 ease-ui hover:bg-sidebar-item-hover hover:text-text-primary aria-[current=page]:bg-sidebar-item-active aria-[current=page]:text-sidebar-item-active-text"
                onClick={sidebarMobileOpen ? closeMobile : undefined}
              >
                <span className="flex items-center justify-center w-5 h-5 shrink-0 text-sidebar-icon transition-colors duration-100 ease-ui group-hover/nav:text-text-primary group-aria-[current=page]/nav:text-sidebar-icon-active" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="flex-1 opacity-100 transition-opacity duration-220 ease-in-out group-data-[collapsed=true]/sidebar:opacity-0 group-data-[collapsed=true]/sidebar:pointer-events-none group-data-[collapsed=true]/sidebar:w-0 group-data-[collapsed=true]/sidebar:overflow-hidden">{item.label}</span>
                {hasBadge && (
                  <>
                    <span className="inline-flex items-center justify-center min-w-4.5 h-4.5 py-0 px-1 rounded-full bg-error text-white text-[10px] font-bold leading-none shrink-0 transition-opacity duration-220 ease-in-out group-data-[collapsed=true]/sidebar:opacity-0 group-data-[collapsed=true]/sidebar:pointer-events-none group-data-[collapsed=true]/sidebar:hidden" aria-label={`${item.badge} unread`}>
                      {(item.badge ?? 0) > 99 ? '99+' : item.badge}
                    </span>
                    <span className="absolute top-1.5 left-6.5 min-w-3.5 h-3.5 py-0 px-[3px] rounded-full bg-error text-white text-[9px] font-bold leading-[14px] hidden items-center justify-center z-1 group-data-[collapsed=true]/sidebar:flex" aria-hidden="true">
                      {(item.badge ?? 0) > 9 ? '9+' : item.badge}
                    </span>
                  </>
                )}
                {/* Tooltip for collapsed state */}
                <span className="absolute left-[calc(var(--sidebar-collapsed-width)_+_var(--space-2))] top-1/2 -translate-y-1/2 bg-bg-inverse text-text-inverse text-xs font-medium py-1 px-2 rounded-sm whitespace-nowrap pointer-events-none opacity-0 transition-opacity duration-100 ease-ui z-(--z-tooltip) shadow-(--shadow-md) group-hover/nav:group-data-[collapsed=true]/sidebar:opacity-100" aria-hidden="true">
                  {item.label}
                  {hasBadge ? ` (${item.badge})` : ''}
                </span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer: user + logout */}
        {currentUser && (
          <div className="border-t border-t-sidebar-border py-3 px-2 shrink-0 flex flex-col gap-1">
            <div className="flex items-center gap-3 py-2 px-3 rounded-md overflow-hidden">
              <span
                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold text-white shrink-0 uppercase tracking-wide select-none"
                style={{ backgroundColor: currentUser.avatarColor }}
                aria-hidden="true"
              >
                {currentUser.avatarInitials}
              </span>
              <div className="flex-1 min-w-0 opacity-100 transition-opacity duration-220 ease-in-out overflow-hidden group-data-[collapsed=true]/sidebar:opacity-0 group-data-[collapsed=true]/sidebar:pointer-events-none group-data-[collapsed=true]/sidebar:w-0">
                <span className="text-sm font-semibold text-text-primary whitespace-nowrap overflow-hidden text-ellipsis block">{currentUser.name}</span>
                <span className="text-xs text-text-tertiary whitespace-nowrap overflow-hidden text-ellipsis block mt-px">{formatRole(currentUser.role)}</span>
              </div>
            </div>
            <button
              type="button"
              className="flex items-center gap-3 py-2 px-3 rounded-md border-0 bg-transparent text-text-tertiary text-sm font-sans font-medium cursor-pointer text-left w-full min-h-10 whitespace-nowrap overflow-hidden transition-colors duration-100 ease-ui hover:bg-error-bg hover:text-error"
              onClick={handleLogout}
              title="Sign out"
            >
              <span className="flex items-center justify-center w-5 h-5 shrink-0 text-sidebar-icon transition-colors duration-100 ease-ui group-hover/nav:text-text-primary group-aria-[current=page]/nav:text-sidebar-icon-active" aria-hidden="true">
                <LogOut size={18} />
              </span>
              <span className="opacity-100 transition-opacity duration-220 ease-in-out group-data-[collapsed=true]/sidebar:opacity-0 group-data-[collapsed=true]/sidebar:pointer-events-none group-data-[collapsed=true]/sidebar:w-0 group-data-[collapsed=true]/sidebar:overflow-hidden">Sign out</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
