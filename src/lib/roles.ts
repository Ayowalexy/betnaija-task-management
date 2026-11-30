import type { UserRole } from '@/types/index';

export const ROLE_LABELS: Record<UserRole, string> = {
  root_admin: 'Root Admin',
  dept_head: 'Department Head',
  team_member: 'Team Member',
  analyst: 'Insights Analyst',
};

export function formatRole(role: UserRole | string | null | undefined): string {
  if (!role) return '—';
  return ROLE_LABELS[role as UserRole] ?? role.replace(/_/g, ' ');
}

/** Roles that are not attached to a department. */
export const DEPARTMENTLESS_ROLES: UserRole[] = ['root_admin', 'analyst'];

/**
 * Routes an analyst can open. Everything else redirects to their insights overview — the
 * backend enforces the same restriction, this just keeps the UI from showing dead ends.
 */
export const ANALYST_ROUTE_PREFIXES = ['/dashboard', '/reports', '/profile'];
