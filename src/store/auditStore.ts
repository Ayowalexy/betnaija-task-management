import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuditLogEntry } from '../services/auditTypes';
import { USERS } from '../mocks/users';
import { TICKETS } from '../mocks/tickets';
import { DEPARTMENTS } from '../mocks/departments';
import { useAuthStore } from './authStore';

/**
 * Mock audit trail. A deterministic history of the last ~45 days is generated on load, and
 * every action performed in this mock app (sign-ins, ticket actions, user changes, reports,
 * share links) is recorded on top of it — persisted to localStorage so it survives reloads.
 */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TEMPLATES: { entityType: string; action: string; method: string; path: string; weight: number; roles: string[] }[] = [
  { entityType: 'auth', action: 'login', method: 'POST', path: '/auth/login', weight: 30, roles: ['root_admin', 'dept_head', 'team_member', 'analyst'] },
  { entityType: 'ticket', action: 'create', method: 'POST', path: '/tickets', weight: 14, roles: ['dept_head', 'team_member'] },
  { entityType: 'ticket', action: 'comment.create', method: 'POST', path: '/tickets/:id/comments', weight: 14, roles: ['dept_head', 'team_member'] },
  { entityType: 'ticket', action: 'assign', method: 'PATCH', path: '/tickets/:id/assign', weight: 8, roles: ['dept_head', 'team_member'] },
  { entityType: 'ticket', action: 'resolve', method: 'PATCH', path: '/tickets/:id/resolve', weight: 8, roles: ['dept_head', 'team_member'] },
  { entityType: 'ticket', action: 'escalate', method: 'PATCH', path: '/tickets/:id/escalate', weight: 3, roles: ['dept_head'] },
  { entityType: 'ticket', action: 'transfer', method: 'PATCH', path: '/tickets/:id/transfer', weight: 3, roles: ['dept_head', 'root_admin'] },
  { entityType: 'ticket', action: 'close', method: 'PATCH', path: '/tickets/:id/close', weight: 4, roles: ['dept_head', 'root_admin'] },
  { entityType: 'shift', action: 'create', method: 'POST', path: '/roster', weight: 4, roles: ['dept_head'] },
  { entityType: 'utility_request', action: 'create', method: 'POST', path: '/utility-requests', weight: 4, roles: ['team_member', 'dept_head'] },
  { entityType: 'utility_request', action: 'approve', method: 'PATCH', path: '/utility-requests/:id/approve', weight: 3, roles: ['dept_head'] },
  { entityType: 'user', action: 'create', method: 'POST', path: '/users', weight: 1, roles: ['root_admin'] },
  { entityType: 'user', action: 'update', method: 'PATCH', path: '/users/:id', weight: 1, roles: ['root_admin'] },
  { entityType: 'department', action: 'update', method: 'PATCH', path: '/departments/:id', weight: 1, roles: ['root_admin'] },
  { entityType: 'settings', action: 'update', method: 'PATCH', path: '/settings', weight: 1, roles: ['root_admin'] },
  { entityType: 'report', action: 'create', method: 'POST', path: '/reports', weight: 1, roles: ['analyst', 'root_admin'] },
];

function seedHistory(): AuditLogEntry[] {
  const rand = mulberry32(4242);
  const now = Date.now();
  const total = TEMPLATES.reduce((s, t) => s + t.weight, 0);
  const out: AuditLogEntry[] = [];
  for (let i = 0; i < 320; i++) {
    let r = rand() * total;
    const tpl = TEMPLATES.find((t) => (r -= t.weight) <= 0) ?? TEMPLATES[0];
    const candidates = USERS.filter((u) => tpl.roles.includes(u.role));
    const actor = candidates[Math.floor(rand() * candidates.length)];
    const ticket = TICKETS[Math.floor(rand() * TICKETS.length)];
    const failed = tpl.entityType === 'auth' && rand() < 0.08;
    const entityId =
      tpl.entityType === 'ticket' ? ticket.id
        : tpl.entityType === 'user' ? USERS[Math.floor(rand() * USERS.length)].id
          : tpl.entityType === 'department' ? DEPARTMENTS[Math.floor(rand() * DEPARTMENTS.length)].id
            : null;
    const at = now - rand() * 45 * 24 * 3600_000;
    out.push({
      id: `seed-${i}`,
      actorId: actor.id,
      actorName: actor.name,
      actorEmail: actor.email,
      actorRole: actor.role,
      departmentId: actor.departmentId,
      departmentName: DEPARTMENTS.find((d) => d.id === actor.departmentId)?.name ?? null,
      action: tpl.action,
      entityType: tpl.entityType,
      entityId,
      method: tpl.method,
      path: `/api/v1${tpl.path.replace(':id', entityId ?? 'x')}`,
      statusCode: failed ? 401 : tpl.method === 'POST' ? 201 : 200,
      outcome: failed ? 'failure' : 'success',
      errorMessage: failed ? 'Invalid user credentials' : null,
      ipAddress: `102.89.${Math.floor(rand() * 255)}.${Math.floor(rand() * 255)}`,
      userAgent: rand() < 0.7 ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0' : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Safari/17.5',
      metadata: tpl.action === 'escalate' ? { body: { note: 'Blocked on vendor response' } } : null,
      createdAt: new Date(at).toISOString(),
    });
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface AuditInput {
  action: string;
  entityType: string;
  entityId?: string | null;
  outcome?: 'success' | 'failure';
  errorMessage?: string | null;
  body?: Record<string, unknown>;
  /** Override the actor (e.g. sign-in before the session exists, or an anonymous share viewer). */
  actor?: { id: string; name: string; email: string; role: string; departmentId: string | null } | null;
}

interface AuditStore {
  recorded: AuditLogEntry[];
  record: (input: AuditInput) => void;
}

const seeded = seedHistory();

export const useAuditStore = create<AuditStore>()(
  persist(
    (set) => ({
      recorded: [],
      record: (input) => {
        const current = useAuthStore.getState().currentUser;
        const actor = input.actor === undefined ? current : input.actor;
        const entry: AuditLogEntry = {
          id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          actorId: actor?.id ?? null,
          actorName: actor?.name ?? null,
          actorEmail: actor?.email ?? null,
          actorRole: actor?.role ?? null,
          departmentId: actor?.departmentId ?? null,
          departmentName: DEPARTMENTS.find((d) => d.id === actor?.departmentId)?.name ?? null,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId ?? null,
          method: input.action.includes('delete') ? 'DELETE' : input.action === 'create' || input.action === 'login' ? 'POST' : 'PATCH',
          path: `/api/v1/${input.entityType.replace('_', '-')}s${input.entityId ? `/${input.entityId}` : ''}`,
          statusCode: input.outcome === 'failure' ? 401 : 200,
          outcome: input.outcome ?? 'success',
          errorMessage: input.errorMessage ?? null,
          ipAddress: '127.0.0.1',
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
          metadata: input.body ? { body: input.body } : null,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ recorded: [entry, ...s.recorded].slice(0, 2000) }));
      },
    }),
    { name: 'flowdesk:mock-audit', partialize: (s) => ({ recorded: s.recorded }) },
  ),
);

/** Seeded history + everything recorded this browser, newest first. */
export function getAllAuditEntries(): AuditLogEntry[] {
  return [...useAuditStore.getState().recorded, ...seeded];
}

/** Convenience for components and stores. */
export const recordAudit = (input: AuditInput) => useAuditStore.getState().record(input);
