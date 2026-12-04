import { cn } from '@/lib/cn';
import { useState, useRef } from 'react';
import { Send, Bold, Italic, List, Code, Paperclip, Smile, Reply, Pencil, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { Comment } from '../../../types/index';
import { Avatar } from '../../../components/ui/index';
import { Button } from '../../../components/ui/index';
import { ConfirmDialog } from '../../../components/shared/ConfirmDialog';
import { useTicketStore } from '../../../store/ticketStore';
import { useAuthStore } from '../../../store/authStore';
import { getUserById } from '../../../mocks/users';
import { USERS } from '../../../mocks/users';

const REACTIONS = ['👍', '❤️', '😂', '🎉'];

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
  onEdit: (id: string, content: string) => void;
  onDelete: (id: string) => void;
  onReact: (id: string, emoji: string) => void;
}

function CommentItem({ comment, currentUserId, onEdit, onDelete, onReact }: CommentItemProps) {
  const author = getUserById(comment.authorId);
  const [showReactions, setShowReactions] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isOwn = currentUserId === comment.authorId;

  function submitEdit() {
    if (editContent.trim()) {
      onEdit(comment.id, editContent);
      setEditing(false);
    }
  }

  if (!author) return null;

  return (
    <div className="group/comment flex gap-3 items-start">
      <Avatar initials={author.avatarInitials} color={author.avatarColor} size="sm" name={author.name} />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-sm font-semibold text-text-primary">{author.name}</span>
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
              rows={3}
              autoFocus
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={submitEdit}>Save</Button>
              <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setEditContent(comment.content); }}>Cancel</Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-text-secondary leading-relaxed m-0 whitespace-pre-wrap [word-break:break-word]">{comment.content}</p>
        )}
        {comment.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {comment.attachments.map((a) => (
              <span key={a.id} className="inline-flex items-center gap-1 text-xs text-primary bg-primary-subtle rounded-sm py-0.5 px-2">
                <Paperclip size={11} aria-hidden="true" />{a.name}
              </span>
            ))}
          </div>
        )}
        {comment.reactions.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {comment.reactions.map((r) => (
              <button key={r.emoji} type="button" className="inline-flex items-center gap-1 text-xs bg-bg-subtle border border-border-default rounded-full py-0.5 px-2 cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-muted" onClick={() => onReact(comment.id, r.emoji)}>
                {r.emoji} {r.userIds.length}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1 opacity-0 transition-opacity duration-100 ease-ui relative group-hover/comment:opacity-100 mt-2">
          <button type="button" className="inline-flex items-center justify-center w-6 h-6 border-0 bg-transparent text-text-tertiary rounded-sm cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" aria-label="Reply">
            <Reply size={12} />
          </button>
          <button type="button" className="inline-flex items-center justify-center w-6 h-6 border-0 bg-transparent text-text-tertiary rounded-sm cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={() => setShowReactions((v) => !v)} aria-label="React">
            <Smile size={12} />
          </button>
          {showReactions && (
            <div className="flex gap-1 bg-bg-elevated border border-border-default rounded-md p-1 shadow-(--shadow-sm) absolute top-7 left-0 z-(--z-popover)">
              {REACTIONS.map((e) => (
                <button key={e} type="button" className="text-[16px] border-0 bg-transparent cursor-pointer p-1 rounded-sm transition-colors duration-100 ease-ui hover:bg-bg-subtle" onClick={() => { onReact(comment.id, e); setShowReactions(false); }}>{e}</button>
              ))}
            </div>
          )}
          {isOwn && (
            <>
              <button type="button" className="inline-flex items-center justify-center w-6 h-6 border-0 bg-transparent text-text-tertiary rounded-sm cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={() => setEditing(true)} aria-label="Edit"><Pencil size={12} /></button>
              <button type="button" className={cn('inline-flex items-center justify-center w-6 h-6 border-0 bg-transparent text-text-tertiary rounded-sm cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary', 'hover:bg-error-bg hover:text-error')} onClick={() => setConfirmDelete(true)} aria-label="Delete"><Trash2 size={12} /></button>
            </>
          )}
        </div>
      </div>
      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => { onDelete(comment.id); setConfirmDelete(false); }}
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
  onSubmit: (content: string, files: File[]) => Promise<void>;
  onTyping: () => void;
}

interface ComposerState {
  content: string;
  files: File[];
  sending: boolean;
}

const INITIAL_COMPOSER: ComposerState = { content: '', files: [], sending: false };

function CommentInput({ onSubmit, onTyping }: CommentInputProps) {
  const [composer, setComposer] = useState<ComposerState>(INITIAL_COMPOSER);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function insertFormat(prefix: string, suffix: string) {
    const el = textareaRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = composer.content.slice(s, e);
    const next = composer.content.slice(0, s) + prefix + selected + suffix + composer.content.slice(e);
    setComposer((c) => ({ ...c, content: next }));
    setTimeout(() => { el.setSelectionRange(s + prefix.length, e + prefix.length); el.focus(); }, 0);
  }

  async function handleSubmit() {
    if (!composer.content.trim() || composer.sending) return;
    setComposer((c) => ({ ...c, sending: true }));
    try {
      await onSubmit(composer.content.trim(), composer.files);
      setComposer(INITIAL_COMPOSER);
    } finally {
      setComposer((c) => ({ ...c, sending: false }));
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleSubmit();
  }

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length) setComposer((c) => ({ ...c, files: [...c.files, ...picked] }));
    e.target.value = '';
  }

  return (
    <div className="border-t border-t-border-default flex flex-col gap-2 pt-4">
      <div className="flex gap-1">
        <button type="button" className="inline-flex items-center justify-center w-7 h-7 border border-border-default bg-bg-elevated rounded-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={() => insertFormat('**', '**')} title="Bold"><Bold size={13} /></button>
        <button type="button" className="inline-flex items-center justify-center w-7 h-7 border border-border-default bg-bg-elevated rounded-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={() => insertFormat('_', '_')} title="Italic"><Italic size={13} /></button>
        <button type="button" className="inline-flex items-center justify-center w-7 h-7 border border-border-default bg-bg-elevated rounded-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={() => insertFormat('- ', '')} title="List"><List size={13} /></button>
        <button type="button" className="inline-flex items-center justify-center w-7 h-7 border border-border-default bg-bg-elevated rounded-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={() => insertFormat('`', '`')} title="Code"><Code size={13} /></button>
      </div>
      <div className="flex gap-3 items-end">
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            className="w-full p-3 border border-border-default rounded-md text-sm font-[inherit] resize-y bg-bg-elevated text-text-primary transition-colors duration-100 ease-ui box-border focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
            placeholder="Write a comment… (Ctrl+Enter to send)"
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            rows={3}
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
        <Button onClick={handleSubmit} disabled={!content.trim()} leftIcon={<Send size={14} />}>Send</Button>
      </div>
    </div>
  );
}

// ── CommentThread ─────────────────────────────────────────────────────────────

interface CommentThreadProps {
  ticketId: string;
  comments: Comment[];
}

export function CommentThread({ ticketId, comments }: CommentThreadProps) {
  const currentUser = useAuthStore((s) => s.currentUser);
  const addComment = useTicketStore((s) => s.addComment);
  const updateTicket = useTicketStore((s) => s.updateTicket);
  const tickets = useTicketStore((s) => s.tickets);
  const ticket = tickets.find((t) => t.id === ticketId);

  function handleSubmit(content: string) {
    if (!currentUser) return;
    const comment: Comment = {
      id: `c-${ticketId}-${Date.now()}`,
      ticketId,
      authorId: currentUser.id,
      content,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      isEdited: false,
      replyToId: null,
      reactions: [],
      attachments: [],
      isActivityEntry: false,
      activityText: null,
    };
    addComment(ticketId, comment);
  }

  function handleEdit(commentId: string, content: string) {
    if (!ticket) return;
    const updated = ticket.comments.map((c) =>
      c.id === commentId ? { ...c, content, isEdited: true, updatedAt: new Date().toISOString() } : c
    );
    updateTicket(ticketId, { comments: updated });
  }

  function handleDelete(commentId: string) {
    if (!ticket) return;
    updateTicket(ticketId, { comments: ticket.comments.filter((c) => c.id !== commentId) });
  }

  function handleReact(commentId: string, emoji: string) {
    if (!ticket || !currentUser) return;
    const updated = ticket.comments.map((c) => {
      if (c.id !== commentId) return c;
      const existing = c.reactions.find((r) => r.emoji === emoji);
      let reactions;
      if (existing) {
        const hasReacted = existing.userIds.includes(currentUser.id);
        reactions = c.reactions.map((r) =>
          r.emoji === emoji
            ? { ...r, userIds: hasReacted ? r.userIds.filter((id) => id !== currentUser.id) : [...r.userIds, currentUser.id] }
            : r
        ).filter((r) => r.userIds.length > 0);
      } else {
        reactions = [...c.reactions, { emoji, userIds: [currentUser.id] }];
      }
      return { ...c, reactions };
    });
    updateTicket(ticketId, { comments: updated });
  }

  return (
    <div className="flex flex-col h-full gap-4">
      <h3 className="text-base font-semibold text-text-primary m-0 border-b border-b-border-default pb-3">Conversation</h3>
      <div className="flex flex-col gap-4 flex-1 overflow-y-auto min-h-0">
        {comments.length === 0 && (
          <p className="text-sm text-text-tertiary text-center py-8 px-0">No comments yet. Be the first to respond.</p>
        )}
        {comments.map((c) =>
          c.isActivityEntry ? (
            <ActivityEntry key={c.id} comment={c} />
          ) : (
            <CommentItem
              key={c.id}
              comment={c}
              currentUserId={currentUser?.id ?? null}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onReact={handleReact}
            />
          )
        )}
      </div>
      <CommentInput onSubmit={handleSubmit} />
    </div>
  );
}
