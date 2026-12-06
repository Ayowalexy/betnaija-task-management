import { create } from 'zustand';
import type { Department, RequestType, RoutingType, SLAConfig } from '../types/index';
import { DEPARTMENTS } from '../mocks/departments';
import { recordAudit } from './auditStore';
import { useUserStore } from './userStore';

/**
 * Mock department directory (main has no backend). Seeded from mocks/departments; edits last
 * for the tab's lifetime. Membership itself lives on each user (User.departmentId in the user
 * store) — use `membersOf` for a department's people, head included.
 */
export interface DepartmentPayload {
  name: string;
  slug: string;
  description: string;
  headId: string | null;
  routing: RoutingType;
  sla: SLAConfig;
  teamsWebhook: string;
  utilityIds: string[];
}

export type RequestTypePayload = Omit<RequestType, 'id'>;

interface DepartmentStore {
  departments: Department[];
  createDepartment: (payload: DepartmentPayload & { requestTypes: RequestTypePayload[] }) => Department;
  updateDepartment: (id: string, patch: Partial<DepartmentPayload>) => void;
  removeDepartment: (id: string) => void;
  addRequestType: (departmentId: string, payload: RequestTypePayload) => void;
  updateRequestType: (departmentId: string, requestTypeId: string, payload: RequestTypePayload) => void;
  removeRequestType: (departmentId: string, requestTypeId: string) => void;
}

let seq = 0;
const rtId = (deptId: string) => `${deptId}-rt-${Date.now().toString(36)}-${++seq}`;

/** Choosing a department head from another department moves them here (root admins stay org-wide). */
function moveHeadIn(headId: string | null | undefined, deptId: string): void {
  if (!headId) return;
  const user = useUserStore.getState().users.find((u) => u.id === headId);
  if (user && user.role === 'dept_head' && user.departmentId !== deptId) {
    useUserStore.getState().setAccess(user.id, user.role, deptId);
  }
}

/** Keeps "one approving department per utility": giving a utility to `deptId` takes it off the others. */
function claimUtilities(list: Department[], deptId: string, utilityIds: string[]): Department[] {
  return list.map((d) =>
    d.id === deptId ? { ...d, utilityIds } : { ...d, utilityIds: d.utilityIds.filter((u) => !utilityIds.includes(u)) },
  );
}

/** A department's people (head included), from the user directory. */
export function membersOf(departmentId: string, users = useUserStore.getState().users) {
  return users.filter((u) => u.departmentId === departmentId && u.status !== 'removed');
}

export const useDepartmentStore = create<DepartmentStore>((set, get) => ({
  departments: DEPARTMENTS.map((d) => ({ ...d, slug: d.slug ?? d.id })),

  createDepartment: (payload) => {
    if (get().departments.some((d) => (d.slug ?? d.id) === payload.slug)) {
      throw new Error(`A department with the slug "${payload.slug}" already exists.`);
    }
    const id = `dept-${Date.now().toString(36)}`;
    const dept: Department = {
      id,
      name: payload.name,
      slug: payload.slug,
      description: payload.description,
      headId: payload.headId ?? '',
      memberIds: [],
      routing: payload.routing,
      sla: payload.sla,
      activeTicketCount: 0,
      teamsWebhook: payload.teamsWebhook,
      requestTypes: payload.requestTypes.map((rt) => ({ ...rt, id: rtId(id) })),
      utilityIds: [],
    };
    set((s) => ({ departments: claimUtilities([...s.departments, dept], id, payload.utilityIds) }));
    moveHeadIn(payload.headId, id);
    recordAudit({ action: 'create', entityType: 'department', entityId: id, body: { name: dept.name } });
    return dept;
  },

  updateDepartment: (id, patch) => {
    if (patch.slug && get().departments.some((d) => d.id !== id && (d.slug ?? d.id) === patch.slug)) {
      throw new Error(`A department with the slug "${patch.slug}" already exists.`);
    }
    const { utilityIds, headId, ...rest } = patch;
    set((s) => {
      let list = s.departments.map((d) =>
        d.id === id ? { ...d, ...rest, ...(headId !== undefined ? { headId: headId ?? '' } : {}) } : d,
      );
      if (utilityIds) list = claimUtilities(list, id, utilityIds);
      return { departments: list };
    });
    moveHeadIn(headId, id);
    recordAudit({ action: 'update', entityType: 'department', entityId: id, body: { ...patch } });
  },

  removeDepartment: (id) => {
    set((s) => ({ departments: s.departments.filter((d) => d.id !== id) }));
    recordAudit({ action: 'delete', entityType: 'department', entityId: id });
  },

  addRequestType: (departmentId, payload) => {
    set((s) => ({
      departments: s.departments.map((d) =>
        d.id === departmentId ? { ...d, requestTypes: [...d.requestTypes, { ...payload, id: rtId(departmentId) }] } : d,
      ),
    }));
    recordAudit({ action: 'request_type.create', entityType: 'department', entityId: departmentId, body: { name: payload.name } });
  },

  updateRequestType: (departmentId, requestTypeId, payload) => {
    set((s) => ({
      departments: s.departments.map((d) =>
        d.id === departmentId
          ? { ...d, requestTypes: d.requestTypes.map((rt) => (rt.id === requestTypeId ? { ...payload, id: rt.id } : rt)) }
          : d,
      ),
    }));
    recordAudit({ action: 'request_type.update', entityType: 'department', entityId: departmentId, body: { name: payload.name } });
  },

  removeRequestType: (departmentId, requestTypeId) => {
    set((s) => ({
      departments: s.departments.map((d) =>
        d.id === departmentId ? { ...d, requestTypes: d.requestTypes.filter((rt) => rt.id !== requestTypeId) } : d,
      ),
    }));
    recordAudit({ action: 'request_type.delete', entityType: 'department', entityId: departmentId });
  },
}));
