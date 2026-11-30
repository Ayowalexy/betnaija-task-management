import { useState, useRef } from 'react';
import { Send, Paperclip } from 'lucide-react';

interface MessageInputProps {
  onSend: (content: string) => void;
}

export function MessageInput({ onSend }: MessageInputProps) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function autoResize() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setValue(e.target.value);
    autoResize();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleSend() {
    const trimmed = value.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  return (
    <div className="py-3 px-4 border-t border-t-border-default bg-bg-elevated flex items-end gap-2">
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
          title="Attach file (not available in demo)"
          onClick={() => {}}
        >
          <Paperclip size={16} />
        </button>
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
  );
}
