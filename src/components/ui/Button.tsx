import { cn } from '@/lib/cn';
import React from 'react';

const VARIANTS = {
  primary: 'border border-transparent bg-primary text-primary-text enabled:hover:bg-primary-hover enabled:active:bg-primary-active',
  secondary: 'border border-border-default bg-bg-subtle text-text-primary enabled:hover:bg-bg-muted enabled:active:border-border-strong enabled:active:bg-bg-muted',
  ghost: 'border border-transparent bg-transparent text-text-primary enabled:hover:bg-bg-subtle enabled:active:bg-bg-muted',
  danger: 'border border-transparent bg-error text-white enabled:hover:bg-error-600 enabled:active:bg-error-700',
  outline: 'border border-border-default bg-transparent text-text-primary enabled:hover:border-border-strong enabled:hover:bg-bg-subtle enabled:active:bg-bg-muted',
} as const;

const SIZES = {
  sm: 'h-8 px-3 py-0 text-xs',
  md: 'h-10 px-4 py-0 text-sm',
  lg: 'h-12 px-6 py-0 text-base',
} as const;

const SPINNER_SIZES = { sm: 'size-3', md: 'size-3.5', lg: 'size-4' } as const;

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      className,
      ...rest
    },
    ref
  ) {
    const cls = cn('relative inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border-0 font-sans text-sm font-medium leading-none no-underline outline-none transition-[background-color,color,border-color,box-shadow,opacity] duration-150 ease-ui focus-visible:shadow-(--shadow-focus) disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50', VARIANTS[variant], SIZES[size], loading && 'opacity-50 cursor-not-allowed pointer-events-none', className);

    return (
      <button
        ref={ref}
        className={cls}
        disabled={disabled || loading}
        aria-disabled={disabled || loading}
        {...rest}
      >
        {loading ? (
          <span className={cn('inline-block shrink-0 animate-spin-fast rounded-full border-2 border-current border-t-transparent', SPINNER_SIZES[size])} aria-hidden="true" />
        ) : leftIcon ? (
          <span className="inline-flex items-center shrink-0" aria-hidden="true">
            {leftIcon}
          </span>
        ) : null}
        {children}
        {!loading && rightIcon ? (
          <span className="inline-flex items-center shrink-0" aria-hidden="true">
            {rightIcon}
          </span>
        ) : null}
      </button>
    );
  }
);
