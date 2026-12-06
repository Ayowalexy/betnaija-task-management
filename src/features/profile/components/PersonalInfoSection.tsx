import type { ReactElement } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Lock, Phone, Save } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { User } from '@/types/index';
import { Button, Input } from '@/components/ui/index';
import { useAuthStore } from '@/store/authStore';
import { useUserStore } from '@/store/userStore';
import { recordAudit } from '@/store/auditStore';
import { useToast } from '@/hooks/useToast';
import { formatRole } from '@/lib/roles';
import { profileSchema } from '../schemas';
import type { ProfileFormData } from '../schemas';
import { SettingsSection } from './SettingsSection';

const AVATAR_COLORS = ['#4F6EF7', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#475569'];

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase();
}

interface Props {
  user: User;
  departmentName: string | null;
}

export function PersonalInfoSection({ user, departmentName }: Props): ReactElement {
  const { toast } = useToast();
  const updateCurrentUser = useAuthStore((s) => s.updateCurrentUser);
  const updateUser = useUserStore((s) => s.updateUser);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, email: user.email, avatarColor: user.avatarColor, phoneNumber: user.phoneNumber ?? '' },
  });
  const name = useWatch({ control, name: 'name' }) ?? '';
  const avatarColor = useWatch({ control, name: 'avatarColor' });

  async function onSave(data: ProfileFormData) {
    await new Promise((r) => setTimeout(r, 250));
    // Name and avatar appear across the app (top bar, comments, chat), so the signed-in user
    // and the user directory are both updated.
    const phoneNumber = data.phoneNumber.replace(/[\s-]/g, '') || null;
    const patch = { name: data.name.trim(), avatarInitials: initialsOf(data.name), avatarColor: data.avatarColor, phoneNumber };
    updateCurrentUser(patch);
    updateUser(user.id, patch);
    recordAudit({ action: 'update', entityType: 'profile', entityId: user.id, body: { name: patch.name, avatarColor: patch.avatarColor, phoneNumber } });
    reset({ ...data, name: patch.name, phoneNumber: phoneNumber ?? '' });
    toast({ type: 'success', message: 'Profile updated.' });
  }

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <SettingsSection
        title="Profile details"
        description="Your name and avatar appear on tickets, comments, chat and the roster."
        footer={
          <>
            {isDirty && (
              <Button type="button" variant="ghost" size="sm" onClick={() => reset()}>
                Discard
              </Button>
            )}
            <Button type="submit" size="sm" leftIcon={<Save size={14} />} disabled={!isDirty} loading={isSubmitting}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="grid gap-6">
          {/* Avatar colour */}
          <div className="flex flex-wrap items-center gap-5">
            <span
              className="flex size-16 shrink-0 select-none items-center justify-center rounded-full text-xl font-semibold uppercase text-white shadow-(--shadow-sm) transition-colors duration-150 ease-ui"
              style={{ backgroundColor: avatarColor }}
              aria-hidden="true"
            >
              {name.trim() ? initialsOf(name) : user.avatarInitials}
            </span>
            <div>
              <p className="text-sm font-medium text-text-primary">Avatar colour</p>
              <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar colour">
                {AVATAR_COLORS.map((c) => {
                  const selected = c.toLowerCase() === avatarColor?.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={c}
                      onClick={() => setValue('avatarColor', c, { shouldDirty: true })}
                      className={cn(
                        'flex size-7 cursor-pointer items-center justify-center rounded-full text-white ring-offset-2 ring-offset-bg-elevated transition-shadow duration-100 ease-ui hover:ring-2 hover:ring-border-strong',
                        selected && 'ring-2 ring-text-primary hover:ring-text-primary',
                      )}
                      style={{ backgroundColor: c }}
                    >
                      {selected && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Full name" error={errors.name?.message} {...register('name')} />
            <Input
              label="Email address"
              type="email"
              readOnly
              rightIcon={<Lock size={14} aria-hidden="true" />}
              hint="Managed by your administrator"
              className="cursor-not-allowed text-text-secondary"
              {...register('email')}
            />
          </div>

          <Input
            label="Phone number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+234 801 234 5678"
            leftIcon={<Phone size={14} aria-hidden="true" />}
            hint="Used for SMS and WhatsApp alerts. Leave blank to remove it."
            error={errors.phoneNumber?.message}
            wrapperClassName="sm:max-w-[calc(50%-10px)]"
            {...register('phoneNumber')}
          />

          <dl className="grid gap-4 rounded-lg bg-bg-subtle p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-text-tertiary">Role</dt>
              <dd className="mt-1 text-sm font-medium text-text-primary">{formatRole(user.role)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-text-tertiary">Department</dt>
              <dd className="mt-1 text-sm font-medium text-text-primary">{departmentName ?? 'Organisation-wide'}</dd>
            </div>
          </dl>
        </div>
      </SettingsSection>
    </form>
  );
}
