import { useQueryClient } from '@tanstack/react-query';
import { utilityRequestsApi } from '@/api/utility-requests';
import { filesApi } from '@/api/files';
import { qk } from '@/queries/keys';
import { ConversationThread } from '@/components/shared/ConversationThread';
import type { ChatEvent } from '@/components/shared/ConversationThread';

interface UtilityRequestCommentThreadProps {
  requestId: string;
}

const LOG_ACTION: Record<ChatEvent, 'commented' | 'comment_edited' | 'comment_deleted'> = {
  commented: 'commented',
  edited: 'comment_edited',
  deleted: 'comment_deleted',
};

/**
 * The request's conversation lives in a Stream channel (real-time delivery, typing, reactions,
 * attachments). Each comment event is recorded in the request's activity log.
 */
export function UtilityRequestCommentThread({ requestId }: UtilityRequestCommentThreadProps) {
  const queryClient = useQueryClient();
  return (
    <ConversationThread
      getChannelId={() => utilityRequestsApi.getChatAccess(requestId).then((r) => r.channelId)}
      uploadFile={(file) => filesApi.upload(file, 'utility-request-comment', { requestId })}
      onEvent={(event) =>
        void utilityRequestsApi
          .logChatEvent(requestId, LOG_ACTION[event])
          .then(() => queryClient.invalidateQueries({ queryKey: qk.utilityRequests.detail(requestId) }))
          .catch(() => {})
      }
    />
  );
}
