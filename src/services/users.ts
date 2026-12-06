/** MOCK users service — backed by the in-memory user store. */
import { useUserStore } from '@/store/userStore';
import { useAuthStore } from '@/store/authStore';
import { recordAudit } from '@/store/auditStore';
import type { User, UserRole } from '@/types/index';
import { mockDelay, paginate } from './common';
import type { PaginatedResponse } from './common';

export interface UpdateUserPayload {
  role?: UserRole;
  departmentId?: string | null;
}

const users = () => useUserStore.getState().users;
const find = (id: string) => {
  const u = users().find((x) => x.id === id && x.status !== 'removed');
  if (!u) throw new Error('User not found');
  return u;
};

/** Same safety rules as the backend: no self-disable/remove, never the last active admin. */
function assertManageable(id: string) {
  const target = find(id);
  if (useAuthStore.getState().currentUser?.id === id) throw new Error('You cannot disable or remove your own account.');
  const activeAdmins = users().filter((u) => u.role === 'root_admin' && u.status === 'active');
  if (target.role === 'root_admin' && target.status === 'active' && activeAdmins.length <= 1) {
    throw new Error('This is the last active root admin and cannot be disabled or removed.');
  }
  return target;
}

const AVATAR_COLORS = ['#4F6EF7', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#0ea5e9'];

export interface CreateUserPayload {
  name: string;
  email: string;
  role: UserRole;
  departmentId: string | null;
}

export const usersApi = {
  /** Adds a user. The API build also emails an invitation; the mock reports it as sent. */
  create: async (payload: CreateUserPayload): Promise<User & { emailed: boolean }> => {
    const all = users();
    if (all.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
      throw new Error('A user with this email already exists.');
    }
    const parts = payload.name.trim().split(/\s+/);
    const user: User = {
      id: `u-${Date.now().toString(36)}`,
      name: payload.name.trim(),
      email: payload.email.trim(),
      role: payload.role,
      departmentId: payload.departmentId,
      status: 'active',
      avatarInitials: (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase(),
      avatarColor: AVATAR_COLORS[all.length % AVATAR_COLORS.length],
      joinDate: new Date().toISOString(),
      lastLogin: null,
      isOnline: false,
      isFirstLogin: true,
      notificationPrefs: { email: true, teams: false, whatsapp: false },
    };
    useUserStore.getState().addUser(user);
    recordAudit({ action: 'create', entityType: 'user', entityId: user.id, body: { name: user.name, email: user.email, role: user.role } });
    return mockDelay({ ...user, emailed: true });
  },

  /** Same response shape as PATCH /users/:id/reset-password. */
  resetPassword: async (id: string): Promise<{ message: string; emailed: boolean }> => {
    const u = find(id);
    recordAudit({ action: 'reset_password', entityType: 'user', entityId: id });
    return mockDelay({ message: `Password reset. ${u.name} has been emailed a temporary password.`, emailed: true });
  },

  list: (params: { search?: string; departmentId?: string; role?: string; status?: string; page?: number; limit?: number } = {}): Promise<PaginatedResponse<User>> => {
    const q = params.search?.toLowerCase();
    const rows = users().filter((u) =>
      (params.status ? u.status === params.status : u.status !== 'removed') &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
      (!params.departmentId || u.departmentId === params.departmentId) &&
      (!params.role || u.role === params.role),
    );
    return mockDelay(paginate(rows, params.page ?? 1, params.limit ?? 25), 80);
  },

  update: async (id: string, payload: UpdateUserPayload): Promise<User> => {
    const u = find(id);
    useUserStore.getState().setAccess(id, payload.role ?? u.role, payload.departmentId === undefined ? u.departmentId : payload.departmentId);
    recordAudit({ action: 'update', entityType: 'user', entityId: id, body: { ...payload } });
    return mockDelay(find(id));
  },

  disable: async (id: string): Promise<User> => {
    assertManageable(id);
    useUserStore.getState().disableUser(id);
    recordAudit({ action: 'disable', entityType: 'user', entityId: id });
    return mockDelay(find(id));
  },

  enable: async (id: string): Promise<User> => {
    find(id);
    useUserStore.getState().enableUser(id);
    recordAudit({ action: 'enable', entityType: 'user', entityId: id });
    return mockDelay(find(id));
  },

  remove: async (id: string): Promise<void> => {
    assertManageable(id);
    useUserStore.getState().removeUser(id);
    recordAudit({ action: 'delete', entityType: 'user', entityId: id });
    return mockDelay(undefined);
  },
};
