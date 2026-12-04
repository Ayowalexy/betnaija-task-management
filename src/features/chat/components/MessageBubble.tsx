import { cn } from '@/lib/cn';
import { Check, Paperclip } from 'lucide-react';
import { format } from 'date-fns';
import type { ChatMessage, User } from '../../../types/index';
import { Avatar } from '../../../components/ui/index';

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  sender: User;
  showAvatar: boolean;
}

export function MessageBubble({ message, isOwn, sender, showAvatar }: MessageBubbleProps) {
  const isRead = message.readBy.length >= 2;
  const isDelivered = message.readBy.length >= 1;

  return (
    <div className={cn('flex gap-2 mb-3', isOwn && 'flex-row-reverse')}>
      <div className="shrink-0 w-8">
        {!isOwn && showAvatar && (
          <Avatar initials={sender.avatarInitials} color={sender.avatarColor} size="xs" name={sender.name} />
        )}
      </div>

      <div className={cn('flex max-w-[68%] flex-col gap-1', isOwn && 'items-end')}>
        {!isOwn && showAvatar && (
          <span className="text-xs font-semibold text-text-secondary py-0 px-1 mb-0.5">{sender.name}</span>
        )}

        <div
          className={cn(
            'rounded-lg px-3 py-2 text-sm leading-relaxed [word-break:break-word]',
            isOwn
              ? 'rounded-br-sm bg-primary text-primary-text'
              : 'rounded-bl-sm border border-border-default bg-bg-subtle text-text-primary',
          )}
        >
          {message.content}
          {message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {message.attachments.map((att) => (
                <a key={att.id} href={att.url} target="_blank" rel="noreferrer" className={cn(
                  'flex items-center gap-1 rounded-md border px-2 py-1 text-xs',
                  isOwn ? 'border-white/30 bg-white/20 text-primary-text' : 'border-border-default bg-bg-muted text-text-secondary',
                )}>
                  <Paperclip size={11} />
                  {att.name}
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 py-0 px-1">
          <span className="text-[11px] text-text-disabled">{format(new Date(message.sentAt), 'HH:mm')}</span>
          {isOwn && (
            <span className={cn('flex items-center text-text-disabled', isRead && 'text-primary')}>
              {isDelivered ? (
                <span className="flex">
                  <Check size={12} />
                  <Check className="-ml-1.5" size={12} />
                </span>
              ) : (
                <Check size={12} />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
