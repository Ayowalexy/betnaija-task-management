/** Shared helpers for the mock service layer (main has no backend). */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

/** Resolve after a short delay so loading states behave like a real network call. */
export function mockDelay<T>(value: T, ms = 200): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export function paginate<T>(rows: T[], page = 1, limit = 25): PaginatedResponse<T> {
  const p = Math.max(1, page);
  return { data: rows.slice((p - 1) * limit, p * limit), total: rows.length, page: p, limit };
}
