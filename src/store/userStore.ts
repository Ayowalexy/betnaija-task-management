import { create } from 'zustand';
import type { User, UserRole } from '../types/index';
import { USERS } from '../mocks/users';

/**
 * Mock user directory (main has no backend). Seeded from mocks/users; changes live in memory
 * for the session, like every other mock store on this branch.
 */
interface UserStore {
  users: User[];
  addUser: (u: User) => void;
  updateUser: (id: string, patch: Partial<User>) => void;
  disableUser: (id: string) => void;
  enableUser: (id: string) => void;
  /** Permanent removal: kept for history, hidden from lists, email released. */
  removeUser: (id: string) => void;
  setAccess: (id: string, role: UserRole, departmentId: string | null) => void;
}

export const useUserStore = create<UserStore>((set) => ({
  users: USERS,
  addUser: (u) => set((s) => ({ users: [u, ...s.users] })),
  updateUser: (id, patch) => set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) })),
  disableUser: (id) => set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, status: 'suspended', isOnline: false } : u)) })),
  enableUser: (id) => set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, status: 'active' } : u)) })),
  removeUser: (id) =>
    set((s) => ({
      users: s.users.map((u) =>
        u.id === id ? { ...u, status: 'removed', isOnline: false, departmentId: null, email: `removed+${Date.now()}+${u.email}` } : u,
      ),
    })),
  setAccess: (id, role, departmentId) =>
    set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, role, departmentId } : u)) })),
}));
