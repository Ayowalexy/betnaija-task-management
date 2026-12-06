/** MOCK departments service — reads the in-memory department store. */
import { useDepartmentStore } from '@/store/departmentStore';
import type { Department } from '@/types/index';
import { mockDelay } from './common';

export const departmentsApi = {
  list: (_params?: { limit?: number }): Promise<{ data: Department[]; total: number }> => {
    const departments = useDepartmentStore.getState().departments;
    return mockDelay({ data: departments, total: departments.length }, 50);
  },
};
