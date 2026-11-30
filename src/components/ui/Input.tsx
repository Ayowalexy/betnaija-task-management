import { cn } from '@/lib/cn';
import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  wrapperClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      label,
      error,
      hint,
      leftIcon,
      rightIcon,
      wrapperClassName,
      id,
      className,
      ...rest
    },
    ref
  ) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    const inputCls = cn('w-full h-10 py-0 px-3 font-sans text-sm text-text-primary bg-bg-elevated border border-border-default rounded-md outline-none transition-[border-color,box-shadow] duration-150 ease-ui appearance-none placeholder:text-text-placeholder disabled:bg-bg-subtle disabled:text-text-disabled disabled:cursor-not-allowed', leftIcon && 'pl-10', rightIcon && 'pr-10', error
        ? 'border-error focus:shadow-[0_0_0_3px_rgb(239_68_68/0.2)]'
        : 'enabled:hover:border-border-strong focus:border-border-focus focus:shadow-(--shadow-focus)', className);

    return (
      <div className={cn('flex flex-col gap-1 w-full', wrapperClassName)}>
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-text-primary leading-tight">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="absolute top-1/2 -translate-y-1/2 flex items-center text-text-tertiary pointer-events-none left-3" aria-hidden="true">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={inputCls}
            aria-invalid={!!error}
            aria-describedby={
              error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
            }
            {...rest}
          />
          {rightIcon && (
            <span className="absolute top-1/2 -translate-y-1/2 flex items-center text-text-tertiary pointer-events-none right-3" aria-hidden="true">
              {rightIcon}
            </span>
          )}
        </div>
        {error && (
          <span id={`${inputId}-error`} className="text-xs text-error leading-normal" role="alert">
            {error}
          </span>
        )}
        {!error && hint && (
          <span id={`${inputId}-hint`} className="text-xs text-text-tertiary leading-normal">
            {hint}
          </span>
        )}
      </div>
    );
  }
);
