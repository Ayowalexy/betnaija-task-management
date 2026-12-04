import { cn } from '@/lib/cn';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Check, ChevronDown } from 'lucide-react';

interface Option {
  value: string;
  label: string;
}

interface MultiSelectProps {
  label: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  /** Shown when nothing is selected — an empty selection means "all". */
  allLabel?: string;
}

export function MultiSelect({ label, options, value, onChange, allLabel = 'All' }: MultiSelectProps): ReactElement {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const summary =
    value.length === 0
      ? allLabel
      : value.length === 1
        ? (options.find((o) => o.value === value[0])?.label ?? '1 selected')
        : `${value.length} selected`;

  return (
    <div className="relative flex flex-col gap-1 min-w-37.5" ref={ref}>
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      <button
        type="button"
        className={cn('flex items-center justify-between gap-2 h-9 py-0 px-3 bg-bg-elevated border border-border-default rounded-md text-text-primary text-sm cursor-pointer text-left focus-visible:outline-none focus-visible:shadow-(--shadow-focus) focus-visible:border-border-focus', value.length && 'border-primary')}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="overflow-hidden text-ellipsis whitespace-nowrap">{summary}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute top-[calc(100%_+_4px)] left-0 min-w-55 max-h-75 overflow-y-auto bg-bg-elevated border border-border-default rounded-md shadow-(--shadow-lg) p-1 z-(--z-dropdown)" role="listbox" aria-multiselectable="true" aria-label={label}>
          <div className="flex justify-between py-1 px-2 border-b border-b-border-subtle [&_button]:bg-transparent [&_button]:border-0 [&_button]:text-primary [&_button]:text-xs [&_button]:cursor-pointer [&_button]:py-0.5 [&_button]:px-0 mb-1">
            <button type="button" onClick={() => onChange(options.map((o) => o.value))}>Select all</button>
            <button type="button" onClick={() => onChange([])}>Clear</button>
          </div>
          {options.map((o) => {
            const selected = value.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={selected}
                className="flex items-center gap-2 w-full py-1.5 px-2 bg-transparent border-0 rounded-sm text-sm text-text-primary cursor-pointer text-left hover:bg-bg-muted"
                onClick={() => toggle(o.value)}
              >
                <span className={cn('w-4 h-4 rounded-[4px] border-[1.5px] border-border-strong inline-flex items-center justify-center shrink-0', selected && 'bg-primary border-primary text-white')}>{selected && <Check size={11} strokeWidth={3} />}</span>
                {o.label}
              </button>
            );
          })}
          {!options.length && <div className="p-2 text-sm text-text-tertiary">No options</div>}
        </div>
      )}
    </div>
  );
}
