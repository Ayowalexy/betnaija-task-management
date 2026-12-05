import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { notificationsApi } from '@/api/notifications';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

type ListParams = Parameters<typeof notificationsApi.list>[0];

export function useNotificationList(params: ListParams) {
  return useQuery({
    queryKey: qk.notifications.list(params),
    queryFn: () => notificationsApi.list(params),
    placeholderData: keepPreviousData,
  });
}

export function useMarkNotificationRead() {
  return useApiMutation((id: string) => notificationsApi.markRead(id), { invalidates: AFFECTS.notifications });
}

export function useMarkAllNotificationsRead() {
  return useApiMutation(() => notificationsApi.markAllRead(), { invalidates: AFFECTS.notifications });
}

export function useRemoveNotification() {
  return useApiMutation((id: string) => notificationsApi.remove(id), { invalidates: AFFECTS.notifications });
}
