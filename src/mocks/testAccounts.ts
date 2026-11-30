import type { UserRole } from '../types/index';

/**
 * Test sign-in credentials for the mock build — one per role. Each maps onto an existing mock
 * user so the account lands on that role's real mock data (department, tickets, roster…).
 * Shown on the login page in dev builds only.
 */
export interface TestAccount {
  role: UserRole;
  label: string;
  email: string;
  password: string;
  /** Mock user this account signs in as. */
  userId: string;
}

export const TEST_ACCOUNTS: TestAccount[] = [
  { role: 'root_admin', label: 'Root Admin', email: 'admin@bet9ja.test', password: 'Admin@2026', userId: 'u1' },
  { role: 'dept_head', label: 'Department Head (Technology)', email: 'depthead@bet9ja.test', password: 'Head@2026', userId: 'u2' },
  { role: 'team_member', label: 'Team Member (Technology)', email: 'member@bet9ja.test', password: 'Member@2026', userId: 'u6' },
  { role: 'analyst', label: 'Insights Analyst', email: 'analyst@bet9ja.test', password: 'Analyst@2026', userId: 'u13' },
];

export function findTestAccount(email: string): TestAccount | undefined {
  const e = email.trim().toLowerCase();
  return TEST_ACCOUNTS.find((a) => a.email === e);
}
