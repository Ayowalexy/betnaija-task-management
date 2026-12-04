import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MessageSquare, Users, Wifi, WifiOff } from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';
import { usersApi } from '@/api/users';
import type { DirectoryUser } from '@/api/users';
import type { User } from '@/types/index';
import { Avatar } from '@/components/ui/index';
import { useChat } from '../hooks/useChat';
import { ConversationList } from './ConversationList';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';

function formatDateSeparator(dateStr: string): string {
  const d = new Date(dateStr);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'EEEE, MMMM d');
}

export function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const connected = useChatStore((s) => s.connected);
  const { conversations, activeConversation, loading, typingNames, setActiveConversation, sendMessage, handleTyping, startDirectMessage } = useChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Deliberately the unscoped chat directory, not usersApi.list() — the latter is
  // department-scoped for dept_head callers, which would silently hide any cross-department
  // conversation since chat needs to resolve anyone.
  const [userMap, setUserMap] = useState<Record<string, DirectoryUser>>({});

  useEffect(() => {
    void usersApi.listDirectory().then((users) => {
      setUserMap(Object.fromEntries(users.map((u) => [u.id, u])));
    });
  }, []);

  useEffect(() => {
    if (conversationId) setActiveConversation(conversationId);
  }, [conversationId, setActiveConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length]);

  if (!currentUser) return null;

  async function handleStartDM(userId: string) {
    const id = await startDirectMessage(userId);
    setActiveConversation(id);
    navigate(`/chat/${id}`);
  }

  function getConvName() {
    if (!activeConversation) return '';
    if (activeConversation.type === 'group') return activeConversation.name ?? 'Group';
    const otherId = activeConversation.participantIds.find((id) => id !== currentUser!.id);
    return (otherId && userMap[otherId]?.name) ?? otherId ?? 'Unknown';
  }

  function getConvSub() {
    if (!activeConversation) return '';
    if (activeConversation.type === 'group') {
      return `${activeConversation.participantIds.length} members`;
    }
    const otherId = activeConversation.participantIds.find((id) => id !== currentUser!.id);
    return otherId && userMap[otherId]?.isOnline ? 'Online' : 'Direct message';
  }

  // Group messages by date
  const groupedMessages: { date: string; msgs: NonNullable<typeof activeConversation>['messages'] }[] = [];
  if (activeConversation) {
    for (const msg of activeConversation.messages) {
      const dateKey = format(new Date(msg.sentAt), 'yyyy-MM-dd');
      const group = groupedMessages.find((g) => g.date === dateKey);
      if (group) group.msgs.push(msg);
      else groupedMessages.push({ date: dateKey, msgs: [msg] });
    }
  }

  const dmOtherId = activeConversation?.type === 'dm'
    ? activeConversation.participantIds.find((id) => id !== currentUser.id)
    : null;
  const dmOther = dmOtherId ? userMap[dmOtherId] : null;

  /** Message senders resolved from the chat directory (anyone in the org). */
  function userStub(id: string): User {
    const known = userMap[id];
    return {
      id,
      name: known?.name ?? id,
      email: known?.email ?? '',
      role: 'team_member',
      departmentId: null,
      status: 'active',
      avatarInitials: known?.avatarInitials ?? id.slice(0, 2).toUpperCase(),
      avatarColor: known?.avatarColor ?? '#4F6EF7',
      joinDate: '',
      lastLogin: null,
      isOnline: known?.isOnline ?? false,
      isFirstLogin: false,
      notificationPrefs: { email: true, teams: false, whatsapp: false },
    };
  }

  return (
    <div className="flex h-[calc(100vh_-_56px)] overflow-hidden bg-bg-base">
      <ConversationList
        conversations={conversations}
        activeId={activeConversation?.id ?? null}
        loading={loading}
        userMap={userMap}
        onSelect={(id) => { setActiveConversation(id); navigate(`/chat/${id}`); }}
        onStartDM={handleStartDM}
      />

      <div className="flex-1 flex flex-col min-w-0 bg-bg-elevated">
        {/* Chat connection status */}
        <div className={cn(
          'flex items-center gap-1.5 py-1 px-3 text-xs bg-bg-subtle border-b border-b-border-default',
          connected ? 'text-success' : 'text-text-secondary',
        )}>
          {connected ? <><Wifi size={12} /> Connected</> : <><WifiOff size={12} /> Connecting to chat…</>}
        </div>

        {activeConversation ? (
          <>
            <div className="flex items-center gap-3 py-3 px-4 border-b border-b-border-default bg-bg-elevated shrink-0">
              {activeConversation.type === 'dm' && dmOther ? (
                <Avatar initials={dmOther.avatarInitials} color={dmOther.avatarColor} size="sm" online={dmOther.isOnline} name={dmOther.name} />
              ) : (
                <div className="w-9 h-9 rounded-[50%] bg-bg-muted flex items-center justify-center">
                  <Users size={18} color="var(--color-text-secondary)" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-base font-semibold text-text-primary leading-tight">{getConvName()}</div>
                <div className="text-xs text-text-tertiary mt-0.5">{getConvSub()}</div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 flex flex-col">
              {groupedMessages.map(({ date, msgs }) => (
                <div key={date}>
                  <div className="flex items-center gap-3 my-4 mx-0 before:flex-1 before:h-px before:bg-border-default after:flex-1 after:h-px after:bg-border-default">
                    <span className="text-xs text-text-tertiary whitespace-nowrap py-0 px-2">{formatDateSeparator(date)}</span>
                  </div>
                  {msgs.map((msg, idx) => {
                    const sender = userStub(msg.senderId);
                    const isOwn = msg.senderId === currentUser.id;
                    const prevMsg = idx > 0 ? msgs[idx - 1] : null;
                    const showAvatar = !isOwn && prevMsg?.senderId !== msg.senderId;
                    return (
                      <MessageBubble key={msg.id} message={msg} isOwn={isOwn} sender={sender} showAvatar={showAvatar} />
                    );
                  })}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {typingNames.length > 0 && (
              <p className="m-0 px-4 pb-1 text-xs italic text-text-tertiary">
                {typingNames.join(', ')} {typingNames.length === 1 ? 'is' : 'are'} typing…
              </p>
            )}
            <MessageInput onSend={sendMessage} onTyping={handleTyping} />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-text-tertiary gap-3">
            <div className="w-16 h-16 rounded-full bg-bg-subtle flex items-center justify-center text-text-disabled"><MessageSquare size={28} /></div>
            <p className="text-base font-medium text-text-secondary m-0">Select a conversation</p>
            <p className="text-sm text-text-tertiary m-0">Choose from your conversations on the left or start a new message.</p>
          </div>
        )}
      </div>
    </div>
  );
}
