import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import styles from './MultiSelect.module.css';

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
    <div className={styles.wrap} ref={ref}>
      <span className={styles.label}>{label}</span>
      <button
        type="button"
        className={`${styles.trigger} ${value.length ? styles.active : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={styles.summary}>{summary}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className={styles.menu} role="listbox" aria-multiselectable="true" aria-label={label}>
          <div className={styles.menuActions}>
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
                className={styles.option}
                onClick={() => toggle(o.value)}
              >
                <span className={`${styles.box} ${selected ? styles.boxOn : ''}`}>{selected && <Check size={11} strokeWidth={3} />}</span>
                {o.label}
              </button>
            );
          })}
          {!options.length && <div className={styles.none}>No options</div>}
        </div>
      )}
    </div>
  );
}
