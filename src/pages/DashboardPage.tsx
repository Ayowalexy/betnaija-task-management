import type { ComponentType } from 'react';
import { useAuthStore } from '../store/authStore';

interface DashboardPageProps {
  AdminDashboard: ComponentType;
  DeptHeadDashboard: ComponentType;
  TeamMemberDashboard: ComponentType;
  AnalystDashboard: ComponentType;
}

export function DashboardPage({ AdminDashboard, DeptHeadDashboard, TeamMemberDashboard, AnalystDashboard }: DashboardPageProps) {
  const role = useAuthStore((s) => s.currentUser?.role);

  if (role === 'analyst') return <AnalystDashboard />;
  if (role === 'root_admin') return <AdminDashboard />;
  if (role === 'dept_head') return <DeptHeadDashboard />;
  return <TeamMemberDashboard />;
}
