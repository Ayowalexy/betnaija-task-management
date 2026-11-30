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

export const usersApi = {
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
