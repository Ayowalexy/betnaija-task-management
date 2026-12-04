import type { ReactNode, ReactElement } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps): ReactElement {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-8 gap-3" role="status">
      {icon && <div className="flex items-center justify-center w-16 h-16 rounded-full bg-bg-subtle text-text-tertiary mb-2">{icon}</div>}
      <p className="text-lg font-semibold text-text-primary m-0">{title}</p>
      {description && <p className="text-sm text-text-secondary m-0 max-w-95 leading-relaxed">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
