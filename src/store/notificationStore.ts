import { useMemo } from 'react';
import { create } from 'zustand';
import type { Notification, NotificationType } from '../types/index';
import { NOTIFICATIONS } from '../mocks/notifications';
import { useAuthStore } from './authStore';

/**
 * Mock notification feed (main has no backend). One shared store, so the sidebar and top-bar
 * badges, the dropdown and the notifications page all show the same read state — the mock
 * counterpart of the API build's single notifications cache. Ticket actions push new entries
 * (e.g. a rejection notifies the requestor).
 */
interface NotificationStore {
  notifications: Notification[];
  markRead: (id: string) => void;
  markAllRead: (userId: string) => void;
  push: (input: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    ticketId?: string | null;
    utilityRequestId?: string | null;
  }) => void;
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  notifications: NOTIFICATIONS,
  markRead: (id) =>
    set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)) })),
  markAllRead: (userId) =>
    set((s) => ({ notifications: s.notifications.map((n) => (n.userId === userId ? { ...n, isRead: true } : n)) })),
  push: (input) =>
    set((s) => ({
      notifications: [
        {
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ticketId: null,
          utilityRequestId: null,
          ...input,
          createdAt: new Date().toISOString(),
          isRead: false,
        },
        ...s.notifications,
      ],
    })),
}));

/** Push a notification from outside React (ticket actions, mock services). */
export const pushNotification = (input: Parameters<NotificationStore['push']>[0]) =>
  useNotificationStore.getState().push(input);

/** The signed-in user's notifications, newest first, and their unread count. Analysts get none. */
export function useMyNotifications(): { notifications: Notification[]; unreadCount: number } {
  const user = useAuthStore((s) => s.currentUser);
  const all = useNotificationStore((s) => s.notifications);
  return useMemo(() => {
    if (!user || user.role === 'analyst') return { notifications: [], unreadCount: 0 };
    const notifications = all
      .filter((n) => n.userId === user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return { notifications, unreadCount: notifications.filter((n) => !n.isRead).length };
  }, [all, user]);
}
