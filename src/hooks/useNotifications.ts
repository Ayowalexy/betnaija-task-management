import { useEffect } from 'react';
import { create } from 'zustand';
import type { Notification } from '../types/index';
import { notificationsApi } from '../api/notifications';
import { useAuthStore } from '../store/authStore';

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  refresh: () => Promise<void>;
}

/**
 * One shared notification feed for the whole app: a single fetch + a single SSE stream no
 * matter how many components (sidebar, topbar, …) read the unread count. Separate streams per
 * component would eat the browser's per-host connection limit and stall API requests.
 */
const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  refresh: async () => {
    try {
      const res = await notificationsApi.list({ limit: 50 });
      set({ notifications: res.data, unreadCount: res.unreadCount ?? res.data.filter((n) => !n.isRead).length });
    } catch {
      /* silent — the badge just keeps its last value */
    }
  },
}));

let subscribers = 0;
let stream: EventSource | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;

let connecting = false;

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
    const notif: Notification = JSON.parse((e as MessageEvent).data);
    useNotificationStore.setState((s) => ({
      notifications: [notif, ...s.notifications],
      unreadCount: s.unreadCount + (notif.isRead ? 0 : 1),
    }));
  });
  es.onerror = () => {
    es.close();
    if (stream === es) stream = null;
    clearTimeout(retry);
    retry = setTimeout(() => void connect(), 5000); // reconnect after 5s (picks up a refreshed token)
  };
}

function disconnect(): void {
  clearTimeout(retry);
  stream?.close();
  stream = null;
}

const onChanged = () => void useNotificationStore.getState().refresh();

export function useNotifications() {
  // Analysts get no notifications (insights-only role) — don't poll or open a stream for them.
  const enabled = useAuthStore((s) => s.isAuthenticated && s.currentUser?.role !== 'analyst');
  const userId = useAuthStore((s) => s.currentUser?.id);
  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const refresh = useNotificationStore((s) => s.refresh);

  useEffect(() => {
    if (!enabled) return;
    subscribers += 1;
    if (subscribers === 1) {
      void useNotificationStore.getState().refresh();
      void connect();
      window.addEventListener('flowdesk:notifications-changed', onChanged);
    }
    return () => {
      subscribers -= 1;
      if (subscribers === 0) {
        disconnect();
        window.removeEventListener('flowdesk:notifications-changed', onChanged);
        useNotificationStore.setState({ notifications: [], unreadCount: 0 });
      }
    };
  }, [enabled, userId]);

  return { notifications, unreadCount, refresh };
}
