import { useEffect } from 'react';
import type { ReactNode, ReactElement } from 'react';

interface PageWrapperProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function PageWrapper({
  title,
  subtitle,
  actions,
  children,
}: PageWrapperProps): ReactElement {
  useEffect(() => {
    document.title = `${title} — Bet9ja`;
  }, [title]);

  return (
    <div className="p-6 min-h-0 flex-1 [@media(max-width:600px)]:p-4">
      <div className="flex items-start justify-between gap-4 flex-wrap [@media(max-width:600px)]:flex-col [@media(max-width:600px)]:items-start mb-6">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="text-2xl font-bold text-text-primary m-0 leading-tight tracking-tight [@media(max-width:600px)]:text-xl">{title}</h1>
          {subtitle && <p className="text-sm text-text-secondary m-0 leading-normal">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-3 shrink-0 flex-wrap">{actions}</div>}
      </div>
      <div >{children}</div>
    </div>
  );
}
