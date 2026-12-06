import { cn } from '@/lib/cn';
import { useState, useRef, useEffect, useMemo } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { Send, Bold, Italic, List, Code, Paperclip, Smile, Reply, Pencil, Trash2, X, CornerDownRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { Attachment, Comment } from '@/types/index';
import { Avatar, Button } from '@/components/ui/index';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAuthStore } from '@/store/authStore';
import { useTicketStore } from '@/store/ticketStore';
import { useUserStore } from '@/store/userStore';
import { pushNotification } from '@/store/notificationStore';
import { getUserById } from '@/mocks/users';
import { useToast } from '@/hooks/useToast';
import { renderMarkdown } from '@/lib/renderMarkdown';

const REACTIONS = ['👍', '❤️', '😂', '🎉'];
const DEFAULT_AVATAR_COLOR = '#4F6EF7';
const MAX_FILES = 10;

const ACTION_BTN = 'inline-flex items-center justify-center w-6 h-6 border-0 bg-transparent text-text-tertiary rounded-sm cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary';
const TOOL_BTN = 'inline-flex items-center justify-center w-7 h-7 border border-border-default bg-bg-elevated rounded-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary';

function authorName(c: Comment): string {
  return getUserById(c.authorId)?.name ?? 'Unknown user';
}

/** Mock upload: the file stays in the browser and is linked through an object URL. */
function toAttachment(file: File, i: number): Attachment {
  return {
    id: `att-${Date.now()}-${i}`,
    name: file.name,
    type: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    url: URL.createObjectURL(file),
  };
}

// ── ActivityEntry ─────────────────────────────────────────────────────────────

function ActivityEntry({ comment }: { comment: Comment }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-xs text-text-secondary bg-bg-subtle border border-border-default rounded-full py-1 px-3 text-center">{comment.activityText}</span>
      <span className="text-xs text-text-disabled">
        {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
      </span>
    </div>
  );
}

// ── CommentItem ───────────────────────────────────────────────────────────────

interface CommentItemProps {
  comment: Comment;
  currentUserId: string | null;
  isAdmin: boolean;
  isReply?: boolean;
  onReply: (comment: Comment) => void;
  onEdit: (id: string, content: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
  onReact: (id: string, emoji: string) => Promise<void>;
}

function CommentItem({ comment, currentUserId, isAdmin, isReply = false, onReply, onEdit, onDelete, onReact }: CommentItemProps) {
  const [showReactions, setShowReactions] = useState(false);
  const [edit, setEdit] = useState({ active: false, content: comment.content, saving: false });
  const [del, setDel] = useState({ confirming: false, deleting: false });
  const isOwn = !!currentUserId && currentUserId === comment.authorId;
  const name = authorName(comment);
  const author = getUserById(comment.authorId);

  async function submitEdit() {
    const content = edit.content.trim();
    if (!content) return;
    if (content === comment.content) {
      setEdit((s) => ({ ...s, active: false }));
      return;
    }
    setEdit((s) => ({ ...s, saving: true }));
    const ok = await onEdit(comment.id, content);
    setEdit((s) => ({ ...s, saving: false, active: !ok }));
  }

  async function confirmDelete() {
    setDel({ confirming: true, deleting: true });
    await onDelete(comment.id);
    setDel({ confirming: false, deleting: false });
  }

  return (
    <div className="group/comment flex gap-3 items-start">
      <Avatar
        initials={author?.avatarInitials ?? name.slice(0, 2).toUpperCase()}
        color={author?.avatarColor ?? DEFAULT_AVATAR_COLOR}
        size={isReply ? 'xs' : 'sm'}
        name={name}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-sm font-semibold text-text-primary">{name}</span>
          <span className="text-xs text-text-tertiary">
            {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
            {comment.isEdited && <span className="text-text-disabled italic"> (edited)</span>}
          </span>
        </div>
        {edit.active ? (
          <div className="flex flex-col gap-2">
            <textarea
              className="w-full py-2 px-3 border border-border-focus rounded-md text-sm font-[inherit] resize-y bg-bg-elevated text-text-primary outline-none shadow-(--shadow-focus)"
              value={edit.content}
              onChange={(e) => setEdit((s) => ({ ...s, content: e.target.value }))}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submitEdit(); }}
              rows={3}
              autoFocus
              aria-label="Edit comment"
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void submitEdit()} loading={edit.saving} disabled={!edit.content.trim()}>Save</Button>
              <Button size="sm" variant="ghost" onClick={() => setEdit({ active: false, content: comment.content, saving: false })} disabled={edit.saving}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="text-sm text-text-secondary leading-relaxed m-0 [word-break:break-word] [&_code]:font-mono [&_code]:text-xs [&_code]:bg-bg-subtle [&_code]:rounded-sm [&_code]:px-1 [&_ul]:my-1 [&_ul]:pl-5 [&_ul]:list-disc [&_p]:m-0">
            {renderMarkdown(comment.content)}
          </div>
        )}
        {comment.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {comment.attachments.map((a) => (
              <a
                key={a.id}
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                download={a.name}
                className="inline-flex items-center gap-1 text-xs text-primary bg-primary-subtle rounded-sm py-0.5 px-2 no-underline hover:underline"
              >
                <Paperclip size={11} aria-hidden="true" />{a.name}
              </a>
            ))}
          </div>
        )}
        {comment.reactions.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {comment.reactions.map((r) => {
              const mine = !!currentUserId && r.userIds.includes(currentUserId);
              return (
                <button
                  key={r.emoji}
                  type="button"
                  aria-pressed={mine}
                  className={cn(
                    'inline-flex items-center gap-1 text-xs bg-bg-subtle border border-border-default rounded-full py-0.5 px-2 cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-muted',
                    mine && 'border-primary bg-primary-subtle text-primary',
                  )}
                  onClick={() => void onReact(comment.id, r.emoji)}
                >
                  {r.emoji} {r.userIds.length}
                </button>
              );
            })}
          </div>
        )}
        <div className="flex items-center gap-1 opacity-0 transition-opacity duration-100 ease-ui relative group-hover/comment:opacity-100 focus-within:opacity-100 mt-2">
          {!isReply && (
            <button type="button" className={ACTION_BTN} onClick={() => onReply(comment)} aria-label="Reply">
              <Reply size={12} />
            </button>
          )}
          <button type="button" className={ACTION_BTN} onClick={() => setShowReactions((v) => !v)} aria-label="React">
            <Smile size={12} />
          </button>
          {showReactions && (
            <div className="flex gap-1 bg-bg-elevated border border-border-default rounded-md p-1 shadow-(--shadow-sm) absolute top-7 left-0 z-(--z-popover)">
              {REACTIONS.map((e) => (
                <button key={e} type="button" className="text-[16px] border-0 bg-transparent cursor-pointer p-1 rounded-sm transition-colors duration-100 ease-ui hover:bg-bg-subtle" onClick={() => { void onReact(comment.id, e); setShowReactions(false); }}>{e}</button>
              ))}
            </div>
          )}
          {isOwn && !edit.active && (
            <button type="button" className={ACTION_BTN} onClick={() => setEdit({ active: true, content: comment.content, saving: false })} aria-label="Edit"><Pencil size={12} /></button>
          )}
          {(isOwn || isAdmin) && (
            <button type="button" className={cn(ACTION_BTN, 'hover:bg-error-bg hover:text-error')} onClick={() => setDel({ confirming: true, deleting: false })} aria-label="Delete"><Trash2 size={12} /></button>
          )}
        </div>
      </div>
      <ConfirmDialog
        isOpen={del.confirming}
        onClose={() => !del.deleting && setDel({ confirming: false, deleting: false })}
        onConfirm={() => void confirmDelete()}
        loading={del.deleting}
        title="Delete comment"
        description="Are you sure you want to delete this comment? This cannot be undone."
        danger
        confirmLabel="Delete"
      />
    </div>
  );
}

// ── CommentInput ──────────────────────────────────────────────────────────────

interface CommentInputProps {
  replyTo: Comment | null;
  onCancelReply: () => void;
  onSubmit: (content: string, files: File[]) => Promise<boolean>;
}

function CommentInput({ replyTo, onCancelReply, onSubmit }: CommentInputProps) {
  const [content, setContent] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  // @mentions offer the active mock users.
  const directory = useUserStore((s) => s.users);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (replyTo) textareaRef.current?.focus();
  }, [replyTo]);

  function handleChange(e: ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    setContent(val);
    const atIdx = val.lastIndexOf('@');
    if (atIdx !== -1 && (atIdx === 0 || /\s/.test(val[atIdx - 1]))) {
      const query = val.slice(atIdx + 1).toLowerCase();
      setMentionQuery(query.includes(' ') || query.includes('\n') ? null : query);
    } else {
      setMentionQuery(null);
    }
  }

  function insertFormat(prefix: string, suffix: string) {
    const el = textareaRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = content.slice(s, e);
    const next = content.slice(0, s) + prefix + selected + suffix + content.slice(e);
    setContent(next);
    setTimeout(() => { el.setSelectionRange(s + prefix.length, e + prefix.length); el.focus(); }, 0);
  }

  function insertMention(name: string) {
    const atIdx = content.lastIndexOf('@');
    setContent(`${content.slice(0, atIdx)}@${name} `);
    setMentionQuery(null);
    textareaRef.current?.focus();
  }

  function handleFilePick(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length) setFiles((f) => [...f, ...picked].slice(0, MAX_FILES));
    e.target.value = '';
  }

  async function handleSubmit() {
    const text = content.trim();
    if (!text || sending) return;
    setSending(true);
    const ok = await onSubmit(text, files);
    setSending(false);
    if (ok) {
      setContent('');
      setFiles([]);
      setMentionQuery(null);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void handleSubmit();
    if (e.key === 'Escape' && mentionQuery !== null) setMentionQuery(null);
  }

  const mentionUsers = mentionQuery !== null
    ? directory.filter((u) => u.status === 'active' && u.name.toLowerCase().includes(mentionQuery)).slice(0, 5)
    : [];

  return (
    <div className="border-t border-t-border-default flex flex-col gap-2 pt-4">
      {replyTo && (
        <div className="flex items-center gap-2 py-1.5 px-3 bg-bg-subtle border-l-3 border-l-primary rounded-sm text-xs text-text-secondary">
          <CornerDownRight size={12} aria-hidden="true" className="shrink-0" />
          <span className="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
            Replying to <span className="font-semibold text-text-primary">{authorName(replyTo)}</span>: {replyTo.content}
          </span>
          <button type="button" className="inline-flex bg-transparent border-0 p-0 cursor-pointer text-text-tertiary hover:text-text-primary" onClick={onCancelReply} aria-label="Cancel reply">
            <X size={12} />
          </button>
        </div>
      )}
      <div className="flex gap-1">
        <button type="button" className={TOOL_BTN} onClick={() => insertFormat('**', '**')} title="Bold" aria-label="Bold"><Bold size={13} /></button>
        <button type="button" className={TOOL_BTN} onClick={() => insertFormat('_', '_')} title="Italic" aria-label="Italic"><Italic size={13} /></button>
        <button type="button" className={TOOL_BTN} onClick={() => insertFormat('- ', '')} title="List" aria-label="List"><List size={13} /></button>
        <button type="button" className={TOOL_BTN} onClick={() => insertFormat('`', '`')} title="Code" aria-label="Code"><Code size={13} /></button>
        <button type="button" className={TOOL_BTN} onClick={() => fileInputRef.current?.click()} title="Attach files" aria-label="Attach files" disabled={files.length >= MAX_FILES}>
          <Paperclip size={13} />
        </button>
        <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFilePick} />
      </div>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 text-xs text-primary bg-primary-subtle rounded-sm py-0.5 px-2">
              <Paperclip size={11} aria-hidden="true" />
              {f.name}
              <button type="button" className="inline-flex bg-transparent border-0 p-0 cursor-pointer text-current hover:text-error" onClick={() => setFiles((list) => list.filter((_, idx) => idx !== i))} aria-label={`Remove ${f.name}`}>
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
            className="w-full p-3 border border-border-default rounded-md text-sm font-[inherit] resize-y bg-bg-elevated text-text-primary transition-colors duration-100 ease-ui box-border focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
            placeholder={replyTo ? 'Write a reply… (Ctrl+Enter to send)' : 'Write a comment… (Ctrl+Enter to send)'}
            aria-label={replyTo ? 'Reply' : 'Comment'}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            rows={3}
            disabled={sending}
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
        <Button onClick={() => void handleSubmit()} disabled={!content.trim()} loading={sending} leftIcon={<Send size={14} />}>Send</Button>
      </div>
    </div>
  );
}

// ── CommentThread ─────────────────────────────────────────────────────────────

interface CommentThreadProps {
  ticketId: string;
  /** Comments and activity entries on the ticket, oldest first. */
  comments: Comment[];
}

type FeedItem =
  | { kind: 'activity'; comment: Comment }
  | { kind: 'comment'; comment: Comment; replies: Comment[] };

export function CommentThread({ ticketId, comments }: CommentThreadProps) {
  const currentUser = useAuthStore((s) => s.currentUser);
  const isAdmin = currentUser?.role === 'root_admin';
  const { toast } = useToast();
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const addComment = useTicketStore((s) => s.addComment);
  const updateComment = useTicketStore((s) => s.updateComment);
  const deleteComment = useTicketStore((s) => s.deleteComment);
  const toggleReaction = useTicketStore((s) => s.toggleReaction);
  const listRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef(0);

  // Replies sit under the comment they answer (one level deep: a reply to a reply joins the
  // same thread). Replies whose parent was deleted are shown in the main flow.
  const feed = useMemo<FeedItem[]>(() => {
    const byId = new Map(comments.map((c) => [c.id, c]));
    const rootOf = (c: Comment): string | null => {
      let cur = c;
      const seen = new Set<string>();
      while (cur.replyToId && byId.has(cur.replyToId) && !seen.has(cur.id)) {
        seen.add(cur.id);
        cur = byId.get(cur.replyToId)!;
      }
      return cur.id === c.id ? null : cur.id;
    };
    const replies = new Map<string, Comment[]>();
    const items: FeedItem[] = [];
    for (const c of comments) {
      if (c.isActivityEntry) {
        items.push({ kind: 'activity', comment: c });
        continue;
      }
      const root = rootOf(c);
      if (root) {
        replies.set(root, [...(replies.get(root) ?? []), c]);
      } else {
        items.push({ kind: 'comment', comment: c, replies: [] });
      }
    }
    return items.map((item) => (item.kind === 'comment' ? { ...item, replies: replies.get(item.comment.id) ?? [] } : item));
  }, [comments]);

  // Keep the newest entry in view as the thread grows.
  useEffect(() => {
    const grew = comments.length > prevCountRef.current;
    prevCountRef.current = comments.length;
    if (grew) requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
  }, [comments.length]);

  // A deleted reply target can't be replied to.
  useEffect(() => {
    if (replyTo && !comments.some((c) => c.id === replyTo.id)) setReplyTo(null);
  }, [comments, replyTo]);

  async function handleSubmit(content: string, files: File[]): Promise<boolean> {
    if (!currentUser) return false;
    const comment: Comment = {
      id: `c-${ticketId}-${Date.now()}`,
      ticketId,
      authorId: currentUser.id,
      content,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      isEdited: false,
      replyToId: replyTo?.id ?? null,
      reactions: [],
      attachments: files.map(toAttachment),
      isActivityEntry: false,
      activityText: null,
    };
    addComment(ticketId, comment);
    // As the API does: the assignee and the requestor hear about comments that aren't theirs.
    const ticket = useTicketStore.getState().tickets.find((t) => t.id === ticketId);
    if (ticket) {
      const notify = new Set([ticket.assigneeId, ticket.requestorId].filter((id): id is string => !!id && id !== currentUser.id));
      const snippet = `${content.slice(0, 80)}${content.length > 80 ? '…' : ''}`;
      notify.forEach((userId) =>
        pushNotification({
          userId,
          type: 'new_comment',
          title: 'New comment on your ticket',
          message: `${currentUser.name} left a comment on ticket "${ticket.title}": "${snippet}"`,
          ticketId,
        }),
      );
    }
    setReplyTo(null);
    return true;
  }

  async function handleEdit(commentId: string, content: string): Promise<boolean> {
    updateComment(ticketId, commentId, content);
    return true;
  }

  async function handleDelete(commentId: string) {
    deleteComment(ticketId, commentId);
    toast({ type: 'success', message: 'Comment deleted.' });
  }

  async function handleReact(commentId: string, emoji: string) {
    if (currentUser) toggleReaction(ticketId, commentId, emoji, currentUser.id);
  }

  const itemProps = {
    currentUserId: currentUser?.id ?? null,
    isAdmin,
    onReply: setReplyTo,
    onEdit: handleEdit,
    onDelete: handleDelete,
    onReact: handleReact,
  };

  return (
    <div className="flex flex-col h-full gap-4">
      <h3 className="text-base font-semibold text-text-primary m-0 border-b border-b-border-default pb-3">Conversation</h3>
      <div ref={listRef} className="flex flex-col gap-4 flex-1 overflow-y-auto min-h-0">
        {feed.length === 0 && (
          <p className="text-sm text-text-tertiary text-center py-8 px-0">No comments yet. Be the first to respond.</p>
        )}
        {feed.map((item) =>
          item.kind === 'activity' ? (
            <ActivityEntry key={item.comment.id} comment={item.comment} />
          ) : (
            <div key={item.comment.id} className="flex flex-col gap-3">
              <CommentItem comment={item.comment} {...itemProps} />
              {item.replies.length > 0 && (
                <div className="flex flex-col gap-3 ml-11 pl-3 border-l-2 border-l-border-default">
                  {item.replies.map((r) => (
                    <CommentItem key={r.id} comment={r} isReply {...itemProps} />
                  ))}
                </div>
              )}
            </div>
          ),
        )}
      </div>
      <CommentInput replyTo={replyTo} onCancelReply={() => setReplyTo(null)} onSubmit={handleSubmit} />
    </div>
  );
}
