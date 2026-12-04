import { cn } from '@/lib/cn';
import { useState } from 'react';
import { Plus, Users } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { Conversation } from '@/types/index';
import type { DirectoryUser } from '@/api/users';
import { useAuthStore } from '@/store/authStore';
import { Avatar, Modal } from '@/components/ui/index';

interface ConversationListProps {
  conversations: Conversation[];
  activeId: string | null;
  loading?: boolean;
  userMap: Record<string, DirectoryUser>;
  onSelect: (id: string) => void;
  onStartDM: (userId: string) => void;
}

// Always returns a displayable stub, even if the other participant is missing from the
// directory (e.g. suspended) — a conversation should never silently disappear from the list
// just because we can't resolve a name for the other side.
function getOtherParticipant(conv: Conversation, currentUserId: string, userMap: Record<string, DirectoryUser>): DirectoryUser {
  const otherId = conv.participantIds.find((id) => id !== currentUserId) ?? '';
  return (
    userMap[otherId] ?? {
      id: otherId,
      name: otherId ? `User ${otherId.slice(0, 6)}` : 'Unknown user',
      email: '',
      avatarInitials: otherId.slice(0, 2).toUpperCase() || '?',
      avatarColor: '#4F6EF7',
      isOnline: false,
    }
  );
}

function getUnreadCount(conv: Conversation, currentUserId: string): number {
  return conv.messages.filter((m) => m.senderId !== currentUserId && !m.readBy.includes(currentUserId)).length;
}

export function ConversationList({ conversations, activeId, loading, userMap, onSelect, onStartDM }: ConversationListProps) {
  const currentUser = useAuthStore((s) => s.currentUser);
  const [search, setSearch] = useState('');
  const [newMsgOpen, setNewMsgOpen] = useState(false);

  if (!currentUser) return null;

  const filtered = conversations.filter((conv) => {
    if (conv.type === 'dm') {
      const other = getOtherParticipant(conv, currentUser.id, userMap);
      return other.name.toLowerCase().includes(search.toLowerCase());
    }
    return (conv.name ?? '').toLowerCase().includes(search.toLowerCase());
  });

  const sortedConvs = [...filtered].sort(
    (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
  );

  function handleNewDM(userId: string) {
    const existing = conversations.find(
      (c) => c.type === 'dm' && c.participantIds.includes(userId) && c.participantIds.includes(currentUser!.id)
    );
    if (existing) {
      onSelect(existing.id);
    } else {
      onStartDM(userId);
    }
    setNewMsgOpen(false);
  }

  const otherUsers = Object.values(userMap).filter((u) => u.id !== currentUser.id);

  return (
    <div className="w-70 min-w-70 border-r border-r-border-default bg-bg-elevated flex flex-col overflow-hidden">
      <div className="p-4 border-b border-b-border-subtle">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-text-primary m-0">Messages</h2>
          <button className="flex items-center gap-1 py-1 px-2 bg-primary text-primary-text border-0 rounded-md text-xs font-medium cursor-pointer transition-colors duration-100 ease-ui hover:bg-primary-hover" onClick={() => setNewMsgOpen(true)}>
            <Plus size={12} />
            New
          </button>
        </div>
        <input
          className="w-full py-2 px-3 bg-bg-subtle border border-border-default rounded-md text-sm text-text-primary outline-none box-border focus:border-border-focus focus:shadow-(--shadow-focus) placeholder:text-text-placeholder"
          type="search"
          placeholder="Search conversations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="flex-1 overflow-y-auto py-2 px-0">
        {loading && <p className="py-8 px-4 text-center text-text-tertiary text-sm">Loading conversations…</p>}
        {!loading && sortedConvs.length === 0 && (
          <p className="py-8 px-4 text-center text-text-tertiary text-sm">No conversations found</p>
        )}
        {sortedConvs.map((conv) => {
          const isActive = conv.id === activeId;
          const unread = getUnreadCount(conv, currentUser.id);
          const lastMsg = conv.messages[conv.messages.length - 1];
          const preview = lastMsg ? lastMsg.content.slice(0, 40) + (lastMsg.content.length > 40 ? '…' : '') : '';
          const timeAgo = formatDistanceToNow(new Date(conv.lastMessageAt), { addSuffix: true });

          if (conv.type === 'dm') {
            const other = getOtherParticipant(conv, currentUser.id, userMap);
            return (
              <div
                key={conv.id}
                className={cn('flex items-center gap-3 py-3 px-4 cursor-pointer transition-colors duration-100 ease-ui relative hover:bg-bg-subtle', isActive && 'bg-primary-subtle')}
                onClick={() => onSelect(conv.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onSelect(conv.id)}
              >
                <Avatar initials={other.avatarInitials} color={other.avatarColor} size="sm" online={other.isOnline} name={other.name} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className={cn('max-w-35 overflow-hidden text-ellipsis whitespace-nowrap text-sm font-medium text-text-primary', isActive && 'text-primary')}>{other.name}</span>
                    <span className="text-xs text-text-tertiary whitespace-nowrap shrink-0">{timeAgo}</span>
                  </div>
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-xs text-text-tertiary whitespace-nowrap overflow-hidden text-ellipsis">{preview}</span>
                    {unread > 0 && <span className="min-w-4.5 h-4.5 py-0 px-[5px] bg-primary text-primary-text rounded-full text-[10px] font-semibold flex items-center justify-center leading-none">{unread}</span>}
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div
              key={conv.id}
              className={cn('flex items-center gap-3 py-3 px-4 cursor-pointer transition-colors duration-100 ease-ui relative hover:bg-bg-subtle', isActive && 'bg-primary-subtle')}
              onClick={() => onSelect(conv.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onSelect(conv.id)}
            >
              <div className="w-9 h-9 rounded-full bg-bg-muted flex items-center justify-center text-text-secondary shrink-0"><Users size={16} /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <span className={cn('max-w-35 overflow-hidden text-ellipsis whitespace-nowrap text-sm font-medium text-text-primary', isActive && 'text-primary')}>{conv.name || 'Untitled conversation'}</span>
                  <span className="text-xs text-text-tertiary whitespace-nowrap shrink-0">{timeAgo}</span>
                </div>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="text-xs text-text-tertiary whitespace-nowrap overflow-hidden text-ellipsis">{preview}</span>
                  {unread > 0 && <span className="min-w-4.5 h-4.5 py-0 px-[5px] bg-primary text-primary-text rounded-full text-[10px] font-semibold flex items-center justify-center leading-none">{unread}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal isOpen={newMsgOpen} onClose={() => setNewMsgOpen(false)} title="New Message">
        <div className="flex flex-col gap-3">
          {otherUsers.map((user) => (
            <div key={user.id} className="flex items-center gap-3 p-3 rounded-md cursor-pointer transition-colors duration-100 ease-ui border border-transparent hover:bg-bg-subtle hover:border-border-default" onClick={() => handleNewDM(user.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && handleNewDM(user.id)}>
              <Avatar initials={user.avatarInitials} color={user.avatarColor} size="sm" online={user.isOnline} name={user.name} />
              <div className="flex-1">
                <div className="text-sm font-medium text-text-primary">{user.name}</div>
                <div className="text-xs text-text-tertiary">{user.email}</div>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
