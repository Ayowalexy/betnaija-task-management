import { cn } from '@/lib/cn';
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { Channel as StreamChannel, LocalMessage } from 'stream-chat';
import { Send, Bold, Italic, List, Code, Paperclip, Smile, Pencil, Trash2, ArrowDown, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Avatar } from '@/components/ui/index.js';
import { Button } from '@/components/ui/index.js';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog.js';
import { useAuthStore } from '@/store/authStore.js';
import { useToast } from '@/hooks/useToast.js';
import { utilityRequestsApi } from '@/api/utility-requests.js';
import { filesApi } from '@/api/files.js';
import { usersApi } from '@/api/users.js';
import type { DirectoryUser } from '@/api/users.js';
import { connectStreamUser } from '@/lib/streamChat.js';
import { renderMarkdown } from '@/lib/renderMarkdown.js';

// Stream's reaction.type only allows alphanumeric/underscore/dash/dot — raw emoji glyphs
// are rejected with a 400. Map each picker emoji to a safe type and back for display.
const REACTION_EMOJI_TO_TYPE: Record<string, string> = {
  '👍': 'thumbs_up',
  '❤️': 'heart',
  '😂': 'laugh',
  '🎉': 'party',
};
const REACTION_TYPE_TO_EMOJI: Record<string, string> = Object.fromEntries(
  Object.entries(REACTION_EMOJI_TO_TYPE).map(([emoji, type]) => [type, emoji]),
);
const REACTIONS = Object.keys(REACTION_EMOJI_TO_TYPE);
const DEFAULT_AVATAR_COLOR = '#4F6EF7';
const NEAR_BOTTOM_THRESHOLD_PX = 80;

const ACTION_BTN_CLASS =
  'inline-flex items-center justify-center w-6 h-6 border-0 bg-transparent text-text-tertiary rounded-sm cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary';
const TOOL_BTN_CLASS =
  'inline-flex items-center justify-center w-7 h-7 border border-border-default bg-bg-elevated rounded-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary';

interface ThreadMessage {
  id: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorColor: string;
  content: string;
  createdAt: string;
  isEdited: boolean;
  attachments: { id: string; name: string; url: string }[];
  reactions: { emoji: string; count: number; reactedByMe: boolean }[];
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function mapMessage(m: LocalMessage): ThreadMessage {
  const user = m.user as (LocalMessage['user'] & { avatarColor?: string }) | undefined;
  const authorName = user?.name ?? `User ${(user?.id ?? '').slice(0, 6)}`;
  const ownTypes = new Set((m.own_reactions ?? []).map((r) => r.type));
  const reactionCounts = m.reaction_counts ?? {};
  const createdAt = m.created_at instanceof Date ? m.created_at.toISOString() : (m.created_at ?? new Date().toISOString());
  const updatedAt = m.updated_at instanceof Date ? m.updated_at.toISOString() : m.updated_at;

  return {
    id: m.id,
    authorId: user?.id ?? '',
    authorName,
    authorInitials: initialsOf(authorName),
    authorColor: user?.avatarColor ?? DEFAULT_AVATAR_COLOR,
    content: m.text ?? '',
    createdAt,
    isEdited: !!m.message_text_updated_at || (!!updatedAt && updatedAt !== createdAt),
    attachments: (m.attachments ?? [])
      .filter((a) => a.asset_url)
      .map((a) => ({ id: a.asset_url!, name: a.title ?? 'Attachment', url: a.asset_url! })),
    reactions: Object.entries(reactionCounts)
      .filter(([, count]) => (count ?? 0) > 0)
      .map(([type, count]) => ({
        emoji: REACTION_TYPE_TO_EMOJI[type] ?? type,
        count: count ?? 0,
        reactedByMe: ownTypes.has(type),
      })),
  };
}

interface CommentItemProps {
  comment: ThreadMessage;
  currentUserId: string | null;
  onEdit: (id: string, content: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
  onReact: (id: string, emoji: string) => Promise<void>;
}

function CommentItem({ comment, currentUserId, onEdit, onDelete, onReact }: CommentItemProps) {
  const [showReactions, setShowReactions] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Stream only lets authors edit/delete their own messages — show the controls to them alone.
  const isOwn = currentUserId === comment.authorId;

  async function submitEdit() {
    const next = editContent.trim();
    if (!next || saving) return;
    if (next === comment.content) {
      setEditing(false);
      return;
    }
    setSaving(true);
    if (await onEdit(comment.id, next)) setEditing(false);
    setSaving(false);
  }

  return (
    <div className="group/comment flex gap-3 items-start">
      <Avatar initials={comment.authorInitials} color={comment.authorColor} size="sm" name={comment.authorName} />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-sm font-semibold text-text-primary">{comment.authorName}</span>
          <span className="text-xs text-text-tertiary">
            {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
            {comment.isEdited && <span className="text-text-disabled italic"> (edited)</span>}
          </span>
        </div>
        {editing ? (
          <div className="flex flex-col gap-2">
            <textarea
              className="w-full py-2 px-3 border border-border-focus rounded-md text-sm font-[inherit] resize-y bg-bg-elevated text-text-primary outline-none shadow-(--shadow-focus)"
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submitEdit(); }}
              rows={3}
              autoFocus
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void submitEdit()} loading={saving}>Save</Button>
              <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setEditContent(comment.content); }} disabled={saving}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="text-sm text-text-secondary leading-relaxed m-0 [word-break:break-word] [&_ul]:my-1 [&_ul]:pl-5 [&_ul]:list-disc [&_code]:rounded-sm [&_code]:bg-bg-subtle [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs">
            {renderMarkdown(comment.content)}
          </div>
        )}
        {comment.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {comment.attachments.map((a) => (
              <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary bg-primary-subtle rounded-sm py-0.5 px-2 no-underline hover:underline">
                <Paperclip size={11} aria-hidden="true" />{a.name}
              </a>
            ))}
          </div>
        )}
        {comment.reactions.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {comment.reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                aria-pressed={r.reactedByMe}
                className={cn(
                  'inline-flex items-center gap-1 text-xs bg-bg-subtle border border-border-default rounded-full py-0.5 px-2 cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-muted',
                  r.reactedByMe && 'border-primary bg-primary-subtle text-primary',
                )}
                onClick={() => void onReact(comment.id, r.emoji)}
              >
                {r.emoji} {r.count}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1 opacity-0 transition-opacity duration-100 ease-ui relative group-hover/comment:opacity-100 focus-within:opacity-100 mt-2">
          <button type="button" className={ACTION_BTN_CLASS} onClick={() => setShowReactions((v) => !v)} aria-label="React">
            <Smile size={12} />
          </button>
          {showReactions && (
            <div className="flex gap-1 bg-bg-elevated border border-border-default rounded-md p-1 shadow-(--shadow-sm) absolute top-7 left-0 z-(--z-popover)">
              {REACTIONS.map((e) => (
                <button key={e} type="button" className="text-[16px] border-0 bg-transparent cursor-pointer p-1 rounded-sm transition-colors duration-100 ease-ui hover:bg-bg-subtle" onClick={() => { void onReact(comment.id, e); setShowReactions(false); }}>{e}</button>
              ))}
            </div>
          )}
          {isOwn && !editing && (
            <>
              <button type="button" className={ACTION_BTN_CLASS} onClick={() => { setEditContent(comment.content); setEditing(true); }} aria-label="Edit"><Pencil size={12} /></button>
              <button type="button" className={cn(ACTION_BTN_CLASS, 'hover:bg-error-bg hover:text-error')} onClick={() => setConfirmDelete(true)} aria-label="Delete"><Trash2 size={12} /></button>
            </>
          )}
        </div>
      </div>
      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => { void onDelete(comment.id); setConfirmDelete(false); }}
        title="Delete comment"
        description="Are you sure you want to delete this comment? This cannot be undone."
        danger
        confirmLabel="Delete"
      />
    </div>
  );
}

interface CommentInputProps {
  onSubmit: (content: string, files: File[]) => Promise<boolean>;
  onTyping: () => void;
  disabled?: boolean;
}

function CommentInput({ onSubmit, onTyping, disabled = false }: CommentInputProps) {
  const [content, setContent] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [directory, setDirectory] = useState<DirectoryUser[] | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // The people list for @-mentions is fetched once, the first time someone types "@".
  useEffect(() => {
    if (mentionQuery === null || directory) return;
    usersApi.listDirectory().then(setDirectory).catch(() => setDirectory([]));
  }, [mentionQuery, directory]);

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    setContent(val);
    onTyping();
    const atIdx = val.lastIndexOf('@');
    const query = atIdx === -1 ? null : val.slice(atIdx + 1).toLowerCase();
    setMentionQuery(query !== null && !query.includes(' ') ? query : null);
  }

  function insertMention(name: string) {
    const atIdx = content.lastIndexOf('@');
    setContent(content.slice(0, atIdx) + `@${name} `);
    setMentionQuery(null);
    textareaRef.current?.focus();
  }

  const mentionUsers = mentionQuery !== null && directory
    ? directory.filter((u) => u.name.toLowerCase().includes(mentionQuery)).slice(0, 5)
    : [];

  function insertFormat(prefix: string, suffix: string) {
    const el = textareaRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = content.slice(s, e);
    setContent(content.slice(0, s) + prefix + selected + suffix + content.slice(e));
    setTimeout(() => { el.setSelectionRange(s + prefix.length, e + prefix.length); el.focus(); }, 0);
  }

  async function handleSubmit() {
    if (!content.trim() || sending || disabled) return;
    setSending(true);
    // Keep the draft if posting fails so nothing typed is lost.
    if (await onSubmit(content.trim(), files)) {
      setContent('');
      setFiles([]);
      setMentionQuery(null);
    }
    setSending(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void handleSubmit();
  }

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length) setFiles((prev) => [...prev, ...picked]);
    e.target.value = '';
  }

  return (
    <div className="border-t border-t-border-default flex flex-col gap-2 pt-4">
      <div className="flex gap-1">
        <button type="button" className={TOOL_BTN_CLASS} onClick={() => insertFormat('**', '**')} title="Bold" aria-label="Bold"><Bold size={13} /></button>
        <button type="button" className={TOOL_BTN_CLASS} onClick={() => insertFormat('_', '_')} title="Italic" aria-label="Italic"><Italic size={13} /></button>
        <button type="button" className={TOOL_BTN_CLASS} onClick={() => insertFormat('- ', '')} title="List" aria-label="List"><List size={13} /></button>
        <button type="button" className={TOOL_BTN_CLASS} onClick={() => insertFormat('`', '`')} title="Code" aria-label="Code"><Code size={13} /></button>
        <button type="button" className={TOOL_BTN_CLASS} onClick={() => fileInputRef.current?.click()} title="Attach file" aria-label="Attach file">
          <Paperclip size={13} />
        </button>
        <input ref={fileInputRef} type="file" multiple hidden onChange={handleFilePick} />
      </div>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 text-xs text-primary bg-primary-subtle rounded-sm py-0.5 px-2">
              <Paperclip size={11} aria-hidden="true" />{f.name}
              <button type="button" className="inline-flex border-0 bg-transparent p-0 text-primary cursor-pointer" onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))} aria-label={`Remove ${f.name}`}>
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-3 items-end">
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            className="w-full p-3 border border-border-default rounded-md text-sm font-[inherit] resize-y bg-bg-elevated text-text-primary transition-colors duration-100 ease-ui box-border focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus) disabled:bg-bg-subtle"
            placeholder="Write a comment… (Ctrl+Enter to send)"
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            rows={3}
            disabled={disabled}
          />
          {mentionUsers.length > 0 && (
            <div className="absolute bottom-[calc(100%_+_var(--space-1))] left-0 right-0 bg-bg-elevated border border-border-default rounded-md shadow-(--shadow-md) p-1 z-(--z-dropdown)">
              {mentionUsers.map((u) => (
                <button key={u.id} type="button" className="flex items-center gap-2 py-2 px-3 border-0 bg-transparent rounded-sm text-sm text-text-primary cursor-pointer w-full text-left transition-colors duration-100 ease-ui hover:bg-bg-subtle" onClick={() => insertMention(u.name)}>
                  <Avatar initials={u.avatarInitials} color={u.avatarColor} size="xs" name={u.name} />
                  {u.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <Button onClick={() => void handleSubmit()} disabled={!content.trim() || sending || disabled} loading={sending} leftIcon={<Send size={14} />}>Send</Button>
      </div>
    </div>
  );
}

interface UtilityRequestCommentThreadProps {
  requestId: string;
  /** Called after a comment is posted/edited/deleted, so the activity log can refresh. */
  onActivity?: () => void;
}

/**
 * The request's conversation lives in a Stream channel (real-time delivery, reactions, attachments).
 * The backend grants channel access and records activity-log entries for each comment event.
 */
export function UtilityRequestCommentThread({ requestId, onActivity }: UtilityRequestCommentThreadProps) {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const [channel, setChannel] = useState<StreamChannel | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const bump = useCallback(() => setTick((n) => n + 1), []);

  const listRef = useRef<HTMLDivElement>(null);
  const [nearBottom, setNearBottom] = useState(true);
  const [showNewPill, setShowNewPill] = useState(false);
  const prevCountRef = useRef(0);

  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    // connectStreamUser reuses the session's connection (or waits for it) — safe on a direct page load.
    Promise.all([utilityRequestsApi.getChatAccess(requestId), connectStreamUser(currentUser)])
      .then(async ([{ channelId }, client]) => {
        const ch = client.channel('team', channelId);
        await ch.watch();
        if (!cancelled) {
          setChannel(ch);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoading(false);
          setLoadError(err instanceof Error ? err.message : 'Failed to load the conversation.');
        }
      });
    return () => { cancelled = true; };
  }, [requestId, currentUser]);

  useEffect(() => {
    if (!channel) return;
    const events = [
      'message.new', 'message.updated', 'message.deleted',
      'reaction.new', 'reaction.deleted', 'reaction.updated',
      'typing.start', 'typing.stop',
    ] as const;
    const subs = events.map((e) => channel.on(e, bump));
    return () => { subs.forEach((s) => s.unsubscribe()); };
  }, [channel, bump]);

  const comments = useMemo(
    () => (channel?.state.messages ?? []).filter((m) => m.type !== 'deleted').map(mapMessage),
    // tick forces recomputation when the channel's internal state mutates in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [channel, tick],
  );

  const typingNames = useMemo(() => {
    if (!channel) return [];
    return Object.values(channel.state.typing ?? {})
      .map((e) => e.user)
      .filter((u): u is NonNullable<typeof u> => !!u && u.id !== currentUser?.id)
      .map((u) => (u.name as string | undefined) ?? 'Someone');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, tick, currentUser?.id]);

  // Auto-scroll on new messages only if already near the bottom; otherwise surface a pill.
  useEffect(() => {
    const grew = comments.length > prevCountRef.current;
    prevCountRef.current = comments.length;
    if (!grew) return;
    if (nearBottom) {
      requestAnimationFrame(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
      });
    } else {
      setShowNewPill(true);
    }
  }, [comments.length, nearBottom]);

  function handleScroll() {
    const el = listRef.current;
    if (!el) return;
    const isNear = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_THRESHOLD_PX;
    setNearBottom(isNear);
    if (isNear) setShowNewPill(false);
  }

  function scrollToBottom() {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    setShowNewPill(false);
  }

  const handleTyping = useCallback(() => {
    void channel?.keystroke();
  }, [channel]);

  function logEvent(action: 'commented' | 'comment_edited' | 'comment_deleted') {
    utilityRequestsApi.logChatEvent(requestId, action).then(() => onActivity?.()).catch(() => {});
  }

  async function handleSubmit(content: string, files: File[]): Promise<boolean> {
    if (!channel) return false;
    try {
      const uploaded = await Promise.all(files.map((f) => filesApi.upload(f, 'utility-request-comment', { requestId })));
      const attachments = uploaded.map((a) => ({ type: 'file', asset_url: a.url, title: a.name }));
      await channel.sendMessage({ text: content, attachments: attachments.length ? attachments : undefined });
      void channel.stopTyping();
      logEvent('commented');
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to post comment.' });
      return false;
    }
  }

  async function handleEdit(commentId: string, content: string): Promise<boolean> {
    if (!channel) return false;
    try {
      await channel.getClient().updateMessage({ id: commentId, text: content });
      logEvent('comment_edited');
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update comment.' });
      return false;
    }
  }

  async function handleDelete(commentId: string) {
    if (!channel) return;
    try {
      await channel.getClient().deleteMessage(commentId);
      logEvent('comment_deleted');
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to delete comment.' });
    }
  }

  async function handleReact(commentId: string, emoji: string) {
    if (!channel) return;
    const type = REACTION_EMOJI_TO_TYPE[emoji] ?? emoji;
    const message = channel.state.messages.find((m) => m.id === commentId);
    const alreadyReacted = (message?.own_reactions ?? []).some((r) => r.type === type);
    try {
      if (alreadyReacted) {
        await channel.deleteReaction(commentId, type);
      } else {
        await channel.sendReaction(commentId, { type });
      }
    } catch {
      toast({ type: 'error', message: 'Failed to update the reaction.' });
    }
  }

  return (
    <div className="flex flex-col h-full gap-4">
      <h3 className="text-base font-semibold text-text-primary m-0 border-b border-b-border-default pb-3">Conversation</h3>
      <div className="relative flex-1 min-h-0">
        <div className="flex flex-col gap-4 h-full overflow-y-auto" ref={listRef} onScroll={handleScroll}>
          {loading && <p className="text-sm text-text-tertiary text-center py-8 px-0">Loading conversation…</p>}
          {!loading && loadError && (
            <p className="text-sm text-error-text text-center py-8 px-0" role="alert">{loadError}</p>
          )}
          {!loading && !loadError && comments.length === 0 && (
            <p className="text-sm text-text-tertiary text-center py-8 px-0">No comments yet. Be the first to respond.</p>
          )}
          {comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              currentUserId={currentUser?.id ?? null}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onReact={handleReact}
            />
          ))}
        </div>
        {showNewPill && (
          <button
            type="button"
            className="absolute bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border-0 bg-primary py-1 px-3 text-xs font-medium text-primary-text shadow-(--shadow-md) cursor-pointer"
            onClick={scrollToBottom}
          >
            <ArrowDown size={12} /> New messages
          </button>
        )}
      </div>
      {typingNames.length > 0 && (
        <p className="m-0 -mt-2 text-xs italic text-text-tertiary">
          {typingNames.join(', ')} {typingNames.length === 1 ? 'is' : 'are'} typing…
        </p>
      )}
      <CommentInput onSubmit={handleSubmit} onTyping={handleTyping} disabled={!channel} />
    </div>
  );
}
