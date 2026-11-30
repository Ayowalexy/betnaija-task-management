import { cn } from '@/lib/cn';
import React from 'react';
import { Check, Minus } from 'lucide-react';

interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  description?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox({ label, description, id, checked, className, ...rest }, ref) {
    const generatedId = React.useId();
    const checkboxId = id ?? generatedId;
    const isIndeterminate = rest['aria-checked'] === 'mixed';

    const boxCls = cn('shrink-0 w-4.5 h-4.5 border-2 border-border-default rounded-sm bg-bg-elevated flex items-center justify-center transition-[background-color,border-color,box-shadow] duration-150 ease-ui mt-px group-hover/checkbox:border-border-focus peer-focus-visible:border-border-focus peer-focus-visible:shadow-(--shadow-focus)', checked && 'bg-primary border-primary', isIndeterminate && 'bg-primary border-primary');

    return (
      <label
        htmlFor={checkboxId}
        className={cn('group/checkbox flex items-start gap-2 cursor-pointer w-fit [&:has(input:disabled)]:cursor-not-allowed [&:has(input:disabled)]:opacity-50', className)}
      >
        <input
          ref={ref}
          type="checkbox"
          id={checkboxId}
          className="peer absolute w-px h-px opacity-0 pointer-events-none"
          checked={checked}
          {...rest}
        />
        <span className={boxCls} aria-hidden="true">
          {isIndeterminate ? (
            <span className="text-white flex items-center">
              <Minus size={12} strokeWidth={3} />
            </span>
          ) : checked ? (
            <span className="text-white flex items-center">
              <Check size={12} strokeWidth={3} />
            </span>
          ) : null}
        </span>
        {(label ?? description) && (
          <span className="flex flex-col gap-0.5">
            {label && <span className="text-sm font-medium text-text-primary leading-snug select-none">{label}</span>}
            {description && <span className="text-xs text-text-tertiary leading-normal select-none">{description}</span>}
          </span>
        )}
      </label>
    );
  }
);
