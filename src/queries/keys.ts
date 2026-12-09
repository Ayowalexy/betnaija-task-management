/**
 * Query keys for every server resource. Each area has an `all` prefix: invalidating it refreshes
 * every list, detail and count in that area. Filters are part of the key, so each filter
 * combination is cached separately.
 */
type Params = object | undefined;

export const qk = {
  auth: {
    all: ['auth'] as const,
  },
  tickets: {
    all: ['tickets'] as const,
    lists: () => ['tickets', 'list'] as const,
    list: (filters: Params) => ['tickets', 'list', filters ?? {}] as const,
    detail: (id: string) => ['tickets', 'detail', id] as const,
    activity: (limit: number) => ['tickets', 'activity', limit] as const,
  },
  users: {
    all: ['users'] as const,
    list: (filters: Params) => ['users', 'list', filters ?? {}] as const,
    detail: (id: string) => ['users', 'detail', id] as const,
    directory: () => ['users', 'directory'] as const,
  },
  departments: {
    all: ['departments'] as const,
    list: (filters: Params) => ['departments', 'list', filters ?? {}] as const,
    detail: (id: string) => ['departments', 'detail', id] as const,
  },
  utilities: {
    all: ['utilities'] as const,
    list: (filters: Params) => ['utilities', 'list', filters ?? {}] as const,
    detail: (id: string) => ['utilities', 'detail', id] as const,
  },
  utilityRequests: {
    all: ['utility-requests'] as const,
    list: (filters: Params) => ['utility-requests', 'list', filters ?? {}] as const,
    statusCounts: (filters: Params) => ['utility-requests', 'status-counts', filters ?? {}] as const,
    detail: (id: string) => ['utility-requests', 'detail', id] as const,
  },
  roster: {
    all: ['roster'] as const,
    list: (filters: Params) => ['roster', 'list', filters ?? {}] as const,
  },
  payments: {
    all: ['payments'] as const,
    list: (filters: Params) => ['payments', 'list', filters ?? {}] as const,
    detail: (id: string) => ['payments', 'detail', id] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: (filters: Params) => ['notifications', 'list', filters ?? {}] as const,
    /** The latest notifications + unread count shown in the sidebar/top bar. */
    summary: () => ['notifications', 'summary'] as const,
  },
  profile: {
    all: ['profile'] as const,
    me: () => ['profile', 'me'] as const,
    stats: () => ['profile', 'stats'] as const,
    sessions: () => ['profile', 'sessions'] as const,
    mfa: () => ['profile', 'mfa'] as const,
  },
  settings: {
    all: ['settings'] as const,
  },
  reports: {
    all: ['reports'] as const,
    list: () => ['reports', 'list'] as const,
    detail: (id: string) => ['reports', 'detail', id] as const,
    shares: (id: string) => ['reports', 'shares', id] as const,
    shared: (token: string) => ['reports', 'shared', token] as const,
  },
  audit: {
    all: ['audit'] as const,
    list: (filters: Params) => ['audit', 'list', filters ?? {}] as const,
    facets: () => ['audit', 'facets'] as const,
  },
  insights: {
    all: ['insights'] as const,
    get: (filters: Params) => ['insights', filters ?? {}] as const,
  },
  analytics: {
    all: ['analytics'] as const,
    get: (filters: Params) => ['analytics', filters ?? {}] as const,
  },
} as const;
