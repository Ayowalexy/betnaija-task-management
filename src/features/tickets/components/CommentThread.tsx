import { useMemo } from 'react';
import type { Comment } from '@/types/index';
import { ticketsApi } from '@/api/tickets';
import { filesApi } from '@/api/files';
import { ConversationThread } from '@/components/shared/ConversationThread';
import type { HistoryItem } from '@/components/shared/ConversationThread';

interface CommentThreadProps {
  ticketId: string;
  /** The ticket's stored comments: system activity, plus comments from before the live chat. */
  comments: Comment[];
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * The ticket's conversation: live messages in the ticket's Stream channel (real time, typing,
 * chime), merged with the ticket's stored activity and earlier comments.
 */
export function CommentThread({ ticketId, comments }: CommentThreadProps) {
  const history = useMemo<HistoryItem[]>(
    () =>
      comments.map((c): HistoryItem => {
        if (c.isActivityEntry) return { kind: 'activity', id: c.id, createdAt: c.createdAt, text: c.activityText ?? '' };
        const name = c.authorName ?? 'Someone';
        return {
          kind: 'comment',
          id: c.id,
          createdAt: c.createdAt,
          authorName: name,
          authorInitials: c.authorInitials ?? initialsOf(name),
          authorColor: c.authorColor ?? '#4F6EF7',
          content: c.content,
          isEdited: c.isEdited,
          attachments: (c.attachments ?? []).map((a) => ({ id: a.id, name: a.name, url: a.url })),
          reactions: (c.reactions ?? []).map((r) => ({ emoji: r.emoji, count: r.userIds.length })).filter((r) => r.count > 0),
        };
      }),
    [comments],
  );

  return (
    <ConversationThread
      getChannelId={() => ticketsApi.getChatAccess(ticketId).then((r) => r.channelId)}
      uploadFile={(file) => filesApi.upload(file, 'comment', { ticketId })}
      onEvent={(event, preview) => void ticketsApi.logChatEvent(ticketId, event, preview).catch(() => {})}
      history={history}
    />
  );
}
