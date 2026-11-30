import { cn } from '@/lib/cn';
import React from 'react';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
  wrapperClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      label,
      error,
      hint,
      wrapperClassName,
      id,
      rows = 4,
      className,
      onChange,
      ...rest
    },
    ref
  ) {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;
    const innerRef = React.useRef<HTMLTextAreaElement>(null);

    // Merge refs
    React.useImperativeHandle(ref, () => innerRef.current as HTMLTextAreaElement);

    const handleChange = React.useCallback(
      (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const el = innerRef.current;
        if (el) {
          el.style.height = 'auto';
          el.style.height = `${el.scrollHeight}px`;
        }
        onChange?.(e);
      },
      [onChange]
    );

    const textareaCls = cn('w-full p-3 font-sans text-sm leading-normal text-text-primary bg-bg-elevated border border-border-default rounded-md outline-none resize-y min-h-20 transition-[border-color,box-shadow] duration-150 ease-ui overflow-hidden placeholder:text-text-placeholder disabled:bg-bg-subtle disabled:text-text-disabled disabled:cursor-not-allowed disabled:resize-none', error
        ? 'border-error focus:shadow-[0_0_0_3px_rgb(239_68_68/0.2)]'
        : 'enabled:hover:border-border-strong focus:border-border-focus focus:shadow-(--shadow-focus)', className);

    return (
      <div className={cn('flex flex-col gap-1 w-full', wrapperClassName)}>
        {label && (
          <label htmlFor={textareaId} className="text-sm font-medium text-text-primary leading-tight">
            {label}
          </label>
        )}
        <textarea
          ref={innerRef}
          id={textareaId}
          rows={rows}
          className={textareaCls}
          aria-invalid={!!error}
          aria-describedby={
            error ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined
          }
          onChange={handleChange}
          {...rest}
        />
        {error && (
          <span id={`${textareaId}-error`} className="text-xs text-error leading-normal" role="alert">
            {error}
          </span>
        )}
        {!error && hint && (
          <span id={`${textareaId}-hint`} className="text-xs text-text-tertiary leading-normal">
            {hint}
          </span>
        )}
      </div>
    );
  }
);
