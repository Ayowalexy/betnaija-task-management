import { cn } from '@/lib/cn';
import type { ReactElement } from 'react';
import { Wrench, ListChecks, CalendarCheck2, CalendarOff } from 'lucide-react';
import type { Utility } from '../../../types/index.js';

interface UtilityCardProps {
  utility: Utility;
  onClick: (id: string) => void;
}

export function UtilityCard({ utility, onClick }: UtilityCardProps): ReactElement {
  const isSynced = utility.calendar.enabled;

  return (
    <button
      type="button"
      className="flex flex-col bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm) cursor-pointer text-left w-full p-0 overflow-hidden transition-[box-shadow,border-color,transform,translate,scale,rotate] duration-150 ease-ui hover:shadow-(--shadow-md) hover:border-border-strong hover:scale-101 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
      onClick={() => onClick(utility.id)}
      aria-label={`Open ${utility.name} utility`}
    >
      <div className="flex flex-col gap-3 pt-5 pb-4 px-5">
        <div className="flex items-start justify-between gap-3">
          <div className="w-11 h-11 rounded-md flex items-center justify-center shrink-0 bg-primary-subtle text-primary">
            <Wrench size={22} />
          </div>
          {utility.status === 'inactive' && (
            <span className="inline-flex items-center py-0.5 px-2 rounded-full text-xs font-semibold bg-bg-muted text-text-tertiary whitespace-nowrap">Inactive</span>
          )}
        </div>

        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <h3 className="text-lg font-bold text-text-primary m-0 leading-tight tracking-tight whitespace-nowrap overflow-hidden text-ellipsis">{utility.name}</h3>
          <p className="text-sm text-text-tertiary m-0 leading-relaxed overflow-hidden line-clamp-2">{utility.description || 'No description provided.'}</p>
        </div>
      </div>

      <div className="flex items-center gap-4 py-3 px-5 bg-bg-subtle border-t border-t-border-default border-b border-b-border-default">
        <span className="flex items-center gap-1 text-xs text-text-secondary font-medium [&_svg]:text-text-tertiary [&_svg]:shrink-0">
          <ListChecks size={13} />
          {utility.options.length} {utility.options.length === 1 ? 'option' : 'options'}
        </span>
        <span className="w-px h-3.5 bg-border-default shrink-0" aria-hidden="true" />
        <span className={cn('inline-flex items-center gap-1 py-0.5 px-2 rounded-full text-xs font-semibold whitespace-nowrap', isSynced ? 'bg-success-bg text-success-text' : 'bg-bg-muted text-text-tertiary')}>
          {isSynced ? <CalendarCheck2 size={13} /> : <CalendarOff size={13} />}
          {isSynced ? 'Calendar synced' : 'No calendar'}
        </span>
      </div>

      <div className="flex flex-col gap-3 pt-4 pb-5 px-5">
        <div className="flex flex-wrap gap-2">
          {utility.options.slice(0, 3).map((opt) => (
            <span key={opt.id} className="inline-flex items-center py-[3px] px-2 rounded-sm bg-bg-muted text-text-secondary text-xs font-medium">
              {opt.name}
            </span>
          ))}
          {utility.options.length > 3 && (
            <span className="inline-flex items-center py-[3px] px-2 rounded-sm bg-bg-muted text-text-secondary text-xs font-medium">+{utility.options.length - 3} more</span>
          )}
        </div>
      </div>
    </button>
  );
}
