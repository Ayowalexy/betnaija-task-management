import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Notification } from '../../../types/index';
import { NOTIFICATIONS } from '../../../mocks/notifications';
import { useAuthStore } from '../../../store/authStore';
import { NotificationItem } from './NotificationItem';

interface NotificationDropdownProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationDropdown({ isOpen, onClose }: NotificationDropdownProps) {
  const currentUser = useAuthStore((s) => s.currentUser);
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<Notification[]>(() =>
    NOTIFICATIONS.filter((n) => n.userId === currentUser?.id)
  );

  if (!isOpen || !currentUser) return null;

  const recent = notifications.slice(0, 10);

  function handleMarkAll() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  function handleClick(notif: Notification) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
    );
    if (notif.ticketId) {
      navigate(`/tickets/${notif.ticketId}`);
    } else if (notif.utilityRequestId) {
      navigate(`/utility-requests/${notif.utilityRequestId}`);
    }
    onClose();
  }

  return (
    <>
      <div className="fixed inset-0 z-(--z-dropdown)" onClick={onClose} />
      <div className="fixed top-13 right-4 w-95 max-h-130 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-lg) z-(--z-dropdown) flex flex-col overflow-hidden" role="dialog" aria-label="Notifications">
        <div className="flex items-center justify-between py-3 px-4 border-b border-b-border-default shrink-0">
          <h3 className="text-sm font-semibold text-text-primary m-0">Notifications</h3>
          <button className="text-xs text-primary bg-transparent border-0 cursor-pointer py-1 px-2 rounded-sm transition-colors duration-100 ease-ui font-medium hover:bg-primary-subtle" onClick={handleMarkAll}>
            Mark all as read
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {recent.length === 0 ? (
            <p className="py-8 px-4 text-center text-text-tertiary text-sm">No notifications</p>
          ) : (
            recent.map((n) => (
              <NotificationItem key={n.id} notification={n} onClick={() => handleClick(n)} />
            ))
          )}
        </div>
        <div className="border-t border-t-border-default py-2 px-4 text-center shrink-0">
          <Link to="/notifications" className="text-sm text-primary no-underline font-medium hover:underline" onClick={onClose}>
            View all notifications
          </Link>
        </div>
      </div>
    </>
  );
}
