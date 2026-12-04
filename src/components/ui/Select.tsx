import { cn } from '@/lib/cn';
import React from 'react';
import { ChevronDown } from 'lucide-react';

interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
  wrapperClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      label,
      error,
      options,
      placeholder,
      wrapperClassName,
      id,
      className,
      value,
      ...rest
    },
    ref
  ) {
    const generatedId = React.useId();
    const selectId = id ?? generatedId;

    const selectCls = cn('w-full h-10 py-0 pl-3 pr-10 font-sans text-sm text-text-primary bg-bg-elevated border border-border-default rounded-md outline-none appearance-none cursor-pointer transition-[border-color,box-shadow] duration-150 ease-ui disabled:bg-bg-subtle disabled:text-text-disabled disabled:cursor-not-allowed', error
        ? 'border-error focus:shadow-[0_0_0_3px_rgb(239_68_68/0.2)]'
        : 'enabled:hover:border-border-strong focus:border-border-focus focus:shadow-(--shadow-focus)', !value && placeholder && 'text-text-placeholder', className);

    return (
      <div className={cn('flex flex-col gap-1 w-full', wrapperClassName)}>
        {label && (
          <label htmlFor={selectId} className="text-sm font-medium text-text-primary leading-tight">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <select
            ref={ref}
            id={selectId}
            className={selectCls}
            value={value}
            aria-invalid={!!error}
            aria-describedby={error ? `${selectId}-error` : undefined}
            {...rest}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))}
          </select>
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none flex items-center" aria-hidden="true">
            <ChevronDown size={16} />
          </span>
        </div>
        {error && (
          <span id={`${selectId}-error`} className="text-xs text-error leading-normal" role="alert">
            {error}
          </span>
        )}
      </div>
    );
  }
);
