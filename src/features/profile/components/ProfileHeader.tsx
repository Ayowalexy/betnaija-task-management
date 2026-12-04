import type { ReactElement, ReactNode } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import { Building2, Camera, CalendarDays, Mail, Clock } from 'lucide-react';
import type { User } from '@/types/index';
import { Badge } from '@/components/ui/index';
import { useToast } from '@/hooks/useToast';
import { formatRole } from '@/lib/roles';

export interface ProfileStat {
  label: string;
  value: ReactNode;
  icon: ReactNode;
}

interface ProfileHeaderProps {
  user: User;
  departmentName: string | null;
  stats: ProfileStat[];
}

/** Cover band, large avatar, identity and at-a-glance stats. */
export function ProfileHeader({ user, departmentName, stats }: ProfileHeaderProps): ReactElement {
  const { toast } = useToast();
  const changePhoto = () => toast({ type: 'info', message: 'Photo upload is not available in the demo — pick an avatar colour under Personal info.' });

  return (
    <section className="overflow-hidden rounded-xl border border-border-default bg-bg-elevated shadow-(--shadow-sm)">
      {/* Cover */}
      <div className="relative h-28 overflow-hidden bg-[linear-gradient(120deg,var(--color-primary-600)_0%,var(--color-primary)_45%,#7c3aed_100%)] sm:h-32">
        <span className="absolute -right-10 -top-16 size-56 rounded-full bg-white/10" aria-hidden="true" />
        <span className="absolute right-40 top-10 size-24 rounded-full bg-white/10" aria-hidden="true" />
        <span className="absolute -bottom-20 left-1/3 size-40 rounded-full bg-white/5" aria-hidden="true" />
      </div>

      <div className="px-5 pb-6 sm:px-8">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          {/* Avatar */}
          <button
            type="button"
            onClick={changePhoto}
            className="group/avatar relative -mt-12 size-24 shrink-0 cursor-pointer rounded-full ring-4 ring-bg-elevated focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-border-focus"
            aria-label="Change profile photo"
          >
            <span
              className="flex size-full select-none items-center justify-center rounded-full text-3xl font-semibold uppercase tracking-wide text-white"
              style={{ backgroundColor: user.avatarColor }}
            >
              {user.avatarInitials}
            </span>
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity duration-150 ease-ui group-hover/avatar:opacity-100">
              <Camera size={20} aria-hidden="true" />
            </span>
            {user.isOnline && (
              <span className="absolute bottom-1.5 right-1.5 size-4 rounded-full border-[3px] border-bg-elevated bg-success" aria-label="Online" />
            )}
          </button>

          {/* Identity */}
          <div className="min-w-0 flex-1 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-2xl font-bold tracking-tight text-text-primary">{user.name}</h2>
              <Badge variant="info" size="sm">{formatRole(user.role)}</Badge>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-secondary">
              <span className="inline-flex items-center gap-1.5"><Mail size={14} className="text-text-tertiary" aria-hidden="true" />{user.email}</span>
              <span className="inline-flex items-center gap-1.5"><Building2 size={14} className="text-text-tertiary" aria-hidden="true" />{departmentName ?? 'Organisation-wide'}</span>
            </div>
          </div>

          {/* Meta */}
          <dl className="flex gap-6 pb-1 text-xs text-text-tertiary">
            <div>
              <dt className="flex items-center gap-1"><CalendarDays size={12} aria-hidden="true" />Member since</dt>
              <dd className="mt-0.5 text-sm font-medium text-text-primary">{format(new Date(user.joinDate), 'MMM yyyy')}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1"><Clock size={12} aria-hidden="true" />Last sign-in</dt>
              <dd className="mt-0.5 text-sm font-medium text-text-primary">
                {user.lastLogin ? formatDistanceToNow(new Date(user.lastLogin), { addSuffix: true }) : 'Never'}
              </dd>
            </div>
          </dl>
        </div>

        {stats.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="flex items-center gap-3 rounded-lg border border-border-subtle bg-bg-subtle px-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-bg-elevated text-primary shadow-(--shadow-xs)" aria-hidden="true">
                  {s.icon}
                </span>
                <div className="min-w-0">
                  <div className="text-lg font-bold leading-tight text-text-primary tabular-nums">{s.value}</div>
                  <div className="truncate text-xs text-text-tertiary">{s.label}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
