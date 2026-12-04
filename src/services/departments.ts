/** MOCK departments service. */
import { DEPARTMENTS } from '@/mocks/departments';
import type { Department } from '@/types/index';
import { mockDelay } from './common';

export const departmentsApi = {
  list: (_params?: { limit?: number }): Promise<{ data: Department[]; total: number }> =>
    mockDelay({ data: DEPARTMENTS, total: DEPARTMENTS.length }, 50),
};
