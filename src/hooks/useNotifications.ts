import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Notification } from '../types/index';
import { notificationsApi } from '../api/notifications';
import { useAuthStore } from '../store/authStore';
import { queryClient } from '../lib/queryClient';
import { qk } from '../queries/keys';

type Summary = Awaited<ReturnType<typeof notificationsApi.list>>;

/**
 * Live updates: one SSE stream for the whole app, however many components read the badge. An
 * incoming notification is added to the cached summary and refreshes whatever it is about, so
 * other people's changes to a ticket or booking appear without a reload.
 */
let subscribers = 0;
let stream: EventSource | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;
let connecting = false;

function onNotification(notif: Notification): void {
  queryClient.setQueryData<Summary>(qk.notifications.summary(), (prev) =>
    prev
      ? {
          ...prev,
          data: [notif, ...prev.data.filter((n) => n.id !== notif.id)].slice(0, 50),
          total: prev.total + 1,
          unreadCount: prev.unreadCount + (notif.isRead ? 0 : 1),
        }
      : prev,
  );
  void queryClient.invalidateQueries({ queryKey: qk.notifications.all, refetchType: 'active' });
  if (notif.ticketId) {
    void queryClient.invalidateQueries({ queryKey: qk.tickets.detail(notif.ticketId) });
    void queryClient.invalidateQueries({ queryKey: qk.tickets.lists() });
  }
  if (notif.utilityRequestId) {
    void queryClient.invalidateQueries({ queryKey: qk.utilityRequests.all });
  }
}

async function connect(): Promise<void> {
  if (subscribers === 0 || stream || connecting) return;
  connecting = true;
  const es = await notificationsApi.createSSEConnection().finally(() => {
    connecting = false;
  });
  if (!es) return;
  if (subscribers === 0 || stream) {
    es.close();
    return;
  }
  stream = es;
  es.addEventListener('notification', (e) => {
    try {
      onNotification(JSON.parse((e as MessageEvent).data) as Notification);
    } catch {
      /* ignore malformed events */
    }
  });
  es.onerror = () => {
    es.close();
    if (stream === es) stream = null;
    clearTimeout(retry);
    retry = setTimeout(() => void connect(), 5000); // reconnect after 5s with a fresh token
  };
}

function disconnect(): void {
  clearTimeout(retry);
  stream?.close();
  stream = null;
}

/** Latest notifications and the unread count for the sidebar and top bar. */
export function useNotifications() {
  // Analysts get no notifications (insights-only role) — don't fetch or open a stream for them.
  const enabled = useAuthStore((s) => s.isAuthenticated && s.currentUser?.role !== 'analyst');
  const userId = useAuthStore((s) => s.currentUser?.id);

  const query = useQuery({
    queryKey: qk.notifications.summary(),
    queryFn: () => notificationsApi.list({ limit: 50 }),
    enabled,
  });

  useEffect(() => {
    if (!enabled) return;
    subscribers += 1;
    if (subscribers === 1) void connect();
    return () => {
      subscribers -= 1;
      if (subscribers === 0) disconnect();
    };
  }, [enabled, userId]);

  return {
    notifications: query.data?.data ?? [],
    unreadCount: enabled ? (query.data?.unreadCount ?? 0) : 0,
    refresh: () => query.refetch(),
  };
}
