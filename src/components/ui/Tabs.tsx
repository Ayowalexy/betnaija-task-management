import { cn } from '@/lib/cn';

interface Tab {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onChange: (tabId: string) => void;
  variant?: 'underline' | 'pill';
}

export function Tabs({ tabs, activeTab, onChange, variant = 'underline' }: TabsProps) {
  if (variant === 'pill') {
    return (
      <div className="relative w-full">
        <div className="inline-flex items-center gap-1 bg-bg-subtle rounded-md p-1" role="tablist">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                className={cn('inline-flex items-center gap-2 py-2 px-4 font-sans text-sm font-medium text-text-tertiary bg-transparent border-0 rounded-sm cursor-pointer transition-colors duration-150 ease-ui whitespace-nowrap hover:text-text-primary', isActive && 'bg-bg-elevated text-text-primary shadow-(--shadow-xs)')}
                onClick={() => onChange(tab.id)}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className={cn('inline-flex h-4.5 min-w-5 items-center justify-center rounded-full bg-bg-muted px-1 py-0 text-[11px] font-medium leading-none text-text-secondary', isActive && 'bg-primary-subtle text-primary')}>{tab.count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div className="flex items-center border-b border-b-border-default gap-0 relative" role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              className={cn('relative inline-flex items-center gap-2 py-3 px-4 font-sans text-sm font-medium text-text-tertiary bg-transparent border-0 cursor-pointer transition-colors duration-150 ease-ui whitespace-nowrap -mb-px hover:text-text-primary', isActive && 'text-primary border-b-2 border-b-primary')}
              onClick={() => onChange(tab.id)}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className={cn('inline-flex h-4.5 min-w-5 items-center justify-center rounded-full bg-bg-muted px-1 py-0 text-[11px] font-medium leading-none text-text-secondary', isActive && 'bg-primary-subtle text-primary')}>{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
