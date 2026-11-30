import { useState } from 'react';
import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, Mail, MessageSquare, Camera, Save, Lock } from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';
import { useToast } from '../../../hooks/useToast';
import { DEPARTMENTS } from '../../../mocks/departments';
import { PageWrapper } from '../../../components/layout/PageWrapper';
import { Avatar, Badge, Button } from '../../../components/ui/index';
import { profileSchema, changePasswordSchema } from '../schemas';
import type { ProfileFormData, ChangePasswordFormData } from '../schemas';
import { usePasswordStrength } from '../../auth/hooks/usePasswordStrength';
import { formatRole } from '@/lib/roles';

/* ── Left column: Avatar card ── */
function AvatarCard(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const dept = DEPARTMENTS.find((d) => d.id === currentUser?.departmentId);
  if (!currentUser) return <></>;
  const roleLabel = formatRole(currentUser.role);

  function onPhotoClick() {
    toast({ type: 'info', message: 'Change photo is not available in demo.' });
  }

  return (
    <div className="bg-bg-elevated border border-border-default rounded-lg p-6 shadow-(--shadow-sm)">
      <h2 className="text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4">Profile</h2>
      <div className="flex flex-col items-center gap-3 py-2 px-0">
        <div
          className="group/avatar-wrap relative cursor-pointer rounded-full"
          onClick={onPhotoClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onPhotoClick()}
        >
          <Avatar initials={currentUser.avatarInitials} color={currentUser.avatarColor} size="lg" name={currentUser.name} />
          <div className="absolute inset-0 rounded-full bg-[rgba(0_0_0/0.45)] flex items-center justify-center opacity-0 transition-opacity duration-100 ease-ui group-hover/avatar-wrap:opacity-100"><Camera size={16} color="#fff" /></div>
        </div>
        <p className="text-lg font-semibold text-text-primary m-0">{currentUser.name}</p>
        <div className="flex justify-center">
          <Badge variant="info">{roleLabel}</Badge>
        </div>
        <p className="text-sm text-text-tertiary m-0">{dept?.name ?? 'N/A'}</p>
        <Button variant="ghost" size="sm" leftIcon={<Camera size={14} />} onClick={onPhotoClick}>
          Change Photo
        </Button>
      </div>
    </div>
  );
}

/* ── Left column: Notification Preferences card ── */
function NotifCard(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const [prefs, setPrefs] = useState({
    email: currentUser?.notificationPrefs.email ?? true,
    teams: currentUser?.notificationPrefs.teams ?? true,
    whatsapp: currentUser?.notificationPrefs.whatsapp ?? false,
  });

  const channels = [
    { key: 'email' as const, icon: <Mail size={16} />, label: 'Email', desc: 'Receive updates via email' },
    { key: 'teams' as const, icon: <MessageSquare size={16} />, label: 'Teams', desc: 'Receive notifications in Microsoft Teams' },
    { key: 'whatsapp' as const, icon: <Bell size={16} />, label: 'WhatsApp', desc: 'Receive updates via WhatsApp' },
  ];

  return (
    <div className="bg-bg-elevated border border-border-default rounded-lg p-6 shadow-(--shadow-sm)">
      <h2 className="text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4">Notification Preferences</h2>
      <div className="flex flex-col">
        {channels.map(({ key, icon, label, desc }) => (
          <div key={key} className="flex items-center gap-3 py-3 px-0 border-b border-b-border-subtle [&:last-of-type]:border-b-0">
            <div className="text-text-tertiary shrink-0 flex items-center">{icon}</div>
            <div className="flex-1 flex flex-col gap-0.5">
              <span className="text-sm font-medium text-text-primary">{label}</span>
              <span className="text-xs text-text-tertiary">{desc}</span>
            </div>
            <label className="relative h-5.5 w-10 shrink-0">
              <input
                type="checkbox"
                className="peer absolute h-0 w-0 opacity-0"
                checked={prefs[key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
              />
              <span className="absolute inset-0 bg-bg-muted rounded-full cursor-pointer transition-colors duration-150 ease-ui before:absolute before:top-[3px] before:left-[3px] before:w-4 before:h-4 before:rounded-full before:bg-white before:transition-transform before:duration-150 before:ease-ui before:shadow-(--shadow-xs) peer-checked:bg-primary peer-checked:before:translate-x-4.5" />
            </label>
          </div>
        ))}
      </div>
      <div className="flex justify-end mt-5">
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<Save size={14} />}
          onClick={() => toast({ type: 'success', message: 'Notification preferences saved.' })}
        >
          Save
        </Button>
      </div>
    </div>
  );
}

/* ── Right column: Edit Profile card ── */
function EditProfileCard(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const { register, handleSubmit, formState: { errors } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: currentUser?.name ?? '', email: currentUser?.email ?? '' },
  });

  function onSave(_data: ProfileFormData) {
    toast({ type: 'success', message: 'Profile updated successfully.' });
  }

  return (
    <div className="bg-bg-elevated border border-border-default rounded-lg p-6 shadow-(--shadow-sm)">
      <h2 className="text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4">Edit Profile</h2>
      <form onSubmit={handleSubmit(onSave)}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-text-secondary mb-1">Full Name</label>
            <input className="py-2 px-3 border border-border-default rounded-md bg-bg-subtle text-text-primary text-sm outline-none transition-[border-color,box-shadow] duration-100 ease-ui font-[inherit] focus:border-border-focus focus:shadow-(--shadow-focus)" {...register('name')} />
            {errors.name && <span className="text-xs text-error">{errors.name.message}</span>}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-text-secondary mb-1">Email</label>
            <input className="py-2 px-3 border border-border-default rounded-md bg-bg-subtle text-text-primary text-sm outline-none transition-[border-color,box-shadow] duration-100 ease-ui font-[inherit] focus:border-border-focus focus:shadow-(--shadow-focus)" type="email" {...register('email')} />
            {errors.email && <span className="text-xs text-error">{errors.email.message}</span>}
          </div>
        </div>
        <div className="flex justify-end mt-5">
          <Button type="submit" variant="primary" size="sm" leftIcon={<Save size={14} />}>
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ── Right column: Change Password card ── */
function ChangePasswordCard(): ReactElement {
  const { toast } = useToast();
  const { register: regPw, handleSubmit, watch, formState: { errors } } = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordSchema),
  });

  const newPw = watch('newPassword', '');
  const { score, label } = usePasswordStrength(newPw);
  const strengthColor = ['transparent', 'var(--color-error)', 'var(--color-warning)', 'var(--color-info)', 'var(--color-success)', 'var(--color-success)'][score] ?? 'transparent';

  function onSave(_data: ChangePasswordFormData) {
    toast({ type: 'success', message: 'Password updated successfully.' });
  }

  return (
    <div className="bg-bg-elevated border border-border-default rounded-lg p-6 shadow-(--shadow-sm)">
      <h2 className="text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4">Change Password</h2>
      <form onSubmit={handleSubmit(onSave)}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-text-secondary mb-1">Current Password</label>
            <input className="py-2 px-3 border border-border-default rounded-md bg-bg-subtle text-text-primary text-sm outline-none transition-[border-color,box-shadow] duration-100 ease-ui font-[inherit] focus:border-border-focus focus:shadow-(--shadow-focus)" type="password" {...regPw('currentPassword')} />
            {errors.currentPassword && <span className="text-xs text-error">{errors.currentPassword.message}</span>}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-text-secondary mb-1">New Password</label>
            <input className="py-2 px-3 border border-border-default rounded-md bg-bg-subtle text-text-primary text-sm outline-none transition-[border-color,box-shadow] duration-100 ease-ui font-[inherit] focus:border-border-focus focus:shadow-(--shadow-focus)" type="password" {...regPw('newPassword')} />
            {newPw && (
              <>
                <div className="h-1 rounded-full bg-bg-muted overflow-hidden mt-1">
                  <div className="h-full rounded-full transition-[width,background-color] duration-150 ease-ui" style={{ width: `${(score / 5) * 100}%`, background: strengthColor }} />
                </div>
                <span className="text-xs text-text-tertiary block mt-1">{label}</span>
              </>
            )}
            {errors.newPassword && <span className="text-xs text-error">{errors.newPassword.message}</span>}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-text-secondary mb-1">Confirm Password</label>
            <input className="py-2 px-3 border border-border-default rounded-md bg-bg-subtle text-text-primary text-sm outline-none transition-[border-color,box-shadow] duration-100 ease-ui font-[inherit] focus:border-border-focus focus:shadow-(--shadow-focus)" type="password" {...regPw('confirmPassword')} />
            {errors.confirmPassword && <span className="text-xs text-error">{errors.confirmPassword.message}</span>}
          </div>
        </div>
        <div className="flex justify-end mt-5">
          <Button type="submit" variant="primary" size="sm" leftIcon={<Lock size={14} />}>
            Update Password
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ── Page root ── */
export function ProfilePage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  if (!currentUser) return <></>;

  return (
    <PageWrapper title="My Profile" subtitle="Manage your account settings">
      <div className="grid grid-cols-[1fr_1fr] gap-6 items-start [@media(max-width:800px)]:grid-cols-[1fr]">
        <div className="flex flex-col gap-6">
          <AvatarCard />
          <NotifCard />
        </div>
        <div className="flex flex-col gap-6">
          <EditProfileCard />
          <ChangePasswordCard />
        </div>
      </div>
    </PageWrapper>
  );
}
