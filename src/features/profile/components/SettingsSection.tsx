import type { ReactElement, ReactNode } from 'react';

interface SettingsSectionProps {
  title: string;
  description: string;
  children: ReactNode;
  /** Card footer, typically the save action. */
  footer?: ReactNode;
}

/** Settings row: explanation on the left, the form card on the right (stacks on small screens). */
export function SettingsSection({ title, description, children, footer }: SettingsSectionProps): ReactElement {
  return (
    <section className="grid gap-4 border-b border-b-border-default py-8 first:pt-2 last:border-b-0 lg:grid-cols-[260px_1fr] lg:gap-10">
      <div>
        <h3 className="text-base font-semibold text-text-primary">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-text-secondary">{description}</p>
      </div>
      <div className="overflow-hidden rounded-xl border border-border-default bg-bg-elevated shadow-(--shadow-xs)">
        <div className="p-5 sm:p-6">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-3 border-t border-t-border-subtle bg-bg-subtle px-5 py-3 sm:px-6">{footer}</div>
        )}
      </div>
    </section>
  );
}
