import { useQueryClient } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import type { Notification } from '@/types/index';
import { qk } from '@/queries/keys';
import { useMarkAllNotificationsRead, useMarkNotificationRead } from '@/queries/notifications';

type NotificationPage = { data: Notification[]; unreadCount: number };

/**
 * Mark-read with an optimistic cache update: every cached notification list (the page's tabs and
 * the sidebar/top bar summary) shows the change at once. On failure the snapshot is restored; on
 * success the mutation hooks invalidate the notifications area, which reconciles with the server.
 */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  const markOne = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  function applyOptimistic(id: string | null): [QueryKey, unknown][] {
    void queryClient.cancelQueries({ queryKey: qk.notifications.all });
    const snapshot = queryClient.getQueriesData({ queryKey: qk.notifications.all });
    queryClient.setQueriesData<NotificationPage>({ queryKey: qk.notifications.all }, (prev) => {
      if (!prev || !Array.isArray(prev.data)) return prev;
      const wasUnread = id === null ? prev.unreadCount : prev.data.some((n) => n.id === id && !n.isRead) ? 1 : 0;
      return {
        ...prev,
        data: prev.data.map((n) => (id === null || n.id === id ? { ...n, isRead: true } : n)),
        unreadCount: Math.max(0, prev.unreadCount - wasUnread),
      };
    });
    return snapshot;
  }

  function rollback(snapshot: [QueryKey, unknown][]) {
    snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
    void queryClient.invalidateQueries({ queryKey: qk.notifications.all });
  }

  async function markRead(notification: Notification): Promise<void> {
    if (notification.isRead) return;
    const snapshot = applyOptimistic(notification.id);
    try {
      await markOne.mutateAsync(notification.id);
    } catch (err) {
      rollback(snapshot);
      throw err;
    }
  }

  async function markAllRead(): Promise<void> {
    const snapshot = applyOptimistic(null);
    try {
      await markAll.mutateAsync();
    } catch (err) {
      rollback(snapshot);
      throw err;
    }
  }

  return { markRead, markAllRead, isMarkingAll: markAll.isPending };
}
