import { useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { MessageSquare, Users } from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import { useAuthStore } from '../../../store/authStore';
import { getUserById, USERS } from '../../../mocks/users';
import { Avatar } from '../../../components/ui/index';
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
  const currentUser = useAuthStore((s) => s.currentUser);
  const { conversations, activeConversation, setActiveConversation, sendMessage } = useChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (conversationId) setActiveConversation(conversationId);
  }, [conversationId, setActiveConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length]);

  if (!currentUser) return null;

  function getConvName() {
    if (!activeConversation) return '';
    if (activeConversation.type === 'group') return activeConversation.name ?? 'Group';
    const other = USERS.find(
      (u) => activeConversation.participantIds.includes(u.id) && u.id !== currentUser!.id
    );
    return other?.name ?? 'Unknown';
  }

  function getConvSub() {
    if (!activeConversation) return '';
    if (activeConversation.type === 'group') {
      return `${activeConversation.participantIds.length} members`;
    }
    const other = USERS.find(
      (u) => activeConversation.participantIds.includes(u.id) && u.id !== currentUser!.id
    );
    return other?.isOnline ? 'Online' : 'Offline';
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

  const dmOther = activeConversation?.type === 'dm'
    ? USERS.find((u) => activeConversation.participantIds.includes(u.id) && u.id !== currentUser.id)
    : null;

  return (
    <div className="flex h-[calc(100vh_-_56px)] overflow-hidden bg-bg-base">
      <ConversationList
        conversations={conversations}
        activeId={activeConversation?.id ?? null}
        onSelect={setActiveConversation}
      />

      <div className="flex-1 flex flex-col min-w-0 bg-bg-elevated">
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
                    const sender = getUserById(msg.senderId);
                    if (!sender) return null;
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

            <MessageInput onSend={sendMessage} />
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
