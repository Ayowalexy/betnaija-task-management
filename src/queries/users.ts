import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { usersApi } from '@/api/users';
import type { CreateUserPayload, UpdateUserPayload } from '@/api/users';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

type ListParams = Parameters<typeof usersApi.list>[0];

export function useUsers(params: ListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.users.list(params),
    queryFn: () => usersApi.list(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useUser(id: string | undefined) {
  return useQuery({ queryKey: qk.users.detail(id ?? ''), queryFn: () => usersApi.get(id!), enabled: !!id });
}

/** Everyone in the organisation (names/avatars for chat, mentions). Changes rarely. */
export function useUserDirectory(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.users.directory(),
    queryFn: () => usersApi.listDirectory(),
    staleTime: 5 * 60_000,
    enabled: options?.enabled ?? true,
  });
}

export function useCreateUser() {
  return useApiMutation((payload: CreateUserPayload) => usersApi.create(payload), { invalidates: AFFECTS.users });
}

export function useUpdateUser() {
  return useApiMutation(({ id, payload }: { id: string; payload: UpdateUserPayload }) => usersApi.update(id, payload), {
    invalidates: AFFECTS.users,
  });
}

export function useDisableUser() {
  return useApiMutation((id: string) => usersApi.disable(id), { invalidates: AFFECTS.users });
}

export function useEnableUser() {
  return useApiMutation((id: string) => usersApi.enable(id), { invalidates: AFFECTS.users });
}

export function useRemoveUser() {
  return useApiMutation((id: string) => usersApi.remove(id), { invalidates: AFFECTS.users });
}

/** Root admin: remove a user's authenticator app (lost phone); signs them out everywhere. */
export function useResetUserMfa() {
  return useApiMutation((id: string) => authApi.resetUserMfa(id), { invalidates: [qk.users.all] });
}

export function useResetUserPassword() {
  return useApiMutation((id: string) => usersApi.resetPassword(id), { invalidates: [qk.users.all] });
}
