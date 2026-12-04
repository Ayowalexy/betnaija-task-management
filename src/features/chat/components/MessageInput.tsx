import { useState, useRef } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { Send, Paperclip, X } from 'lucide-react';

interface MessageInputProps {
  onSend: (content: string, files?: File[]) => void;
  onTyping?: () => void;
}

export function MessageInput({ onSend, onTyping }: MessageInputProps) {
  const [value, setValue] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function autoResize() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  function handleChange(e: ChangeEvent<HTMLTextAreaElement>) {
    setValue(e.target.value);
    autoResize();
    onTyping?.();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleSend() {
    const trimmed = value.trim();
    if (!trimmed) return;
    onSend(trimmed, files.length ? files : undefined);
    setValue('');
    setFiles([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  function handleFilePick(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length) setFiles((prev) => [...prev, ...picked]);
    e.target.value = '';
  }

  return (
    <div className="border-t border-t-border-default bg-bg-elevated">
      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 pt-2">
          {files.map((f, i) => (
            <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1 rounded-md border border-border-default bg-bg-subtle py-0.5 pl-2 pr-1 text-xs text-text-secondary">
              {f.name}
              <button
                type="button"
                className="flex cursor-pointer rounded-sm border-0 bg-transparent p-0.5 text-text-tertiary hover:bg-bg-muted hover:text-text-primary"
                onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                aria-label={`Remove ${f.name}`}
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="py-3 px-4 flex items-end gap-2">
        <div className="flex-1 relative bg-bg-subtle border border-border-default rounded-lg py-2 px-3 flex items-end gap-2 transition-colors duration-100 ease-ui focus-within:border-border-focus focus-within:shadow-(--shadow-focus)">
          <textarea
            ref={textareaRef}
            className="flex-1 border-0 outline-none bg-transparent resize-none text-sm leading-relaxed text-text-primary font-sans max-h-30 overflow-y-auto min-h-6 placeholder:text-text-placeholder"
            placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button
            type="button"
            className="flex items-center justify-center w-8 h-8 border-0 bg-transparent text-text-tertiary cursor-pointer rounded-md transition-colors duration-100 ease-ui shrink-0 hover:text-text-primary hover:bg-bg-muted"
            title="Attach file"
            aria-label="Attach file"
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip size={16} />
          </button>
          <input ref={fileInputRef} type="file" multiple hidden onChange={handleFilePick} />
        </div>
        <button
          type="button"
          className="flex items-center justify-center w-10 h-10 border-0 bg-primary text-primary-text rounded-full cursor-pointer transition-colors duration-100 ease-ui shrink-0 [&:hover:not(:disabled)]:bg-primary-hover disabled:bg-bg-muted disabled:text-text-disabled disabled:cursor-not-allowed"
          onClick={handleSend}
          disabled={!value.trim()}
          aria-label="Send message"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
