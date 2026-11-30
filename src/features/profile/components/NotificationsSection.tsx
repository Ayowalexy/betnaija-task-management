import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Mail, MessageSquare, MessageCircle, Save } from 'lucide-react';
import type { User } from '@/types/index';
import { Button, Switch } from '@/components/ui/index';
import { useAuthStore } from '@/store/authStore';
import { useUserStore } from '@/store/userStore';
import { useToast } from '@/hooks/useToast';
import { SettingsSection } from './SettingsSection';

type Channel = keyof User['notificationPrefs'];

const CHANNELS: { key: Channel; label: string; description: string; icon: ReactNode; tone: string }[] = [
  { key: 'email', label: 'Email', description: 'Ticket assignments, SLA warnings and replies, sent to your inbox.', icon: <Mail size={18} />, tone: 'bg-info-bg text-info' },
  { key: 'teams', label: 'Microsoft Teams', description: 'Posts in your department’s Teams channel.', icon: <MessageSquare size={18} />, tone: 'bg-primary-subtle text-primary' },
  { key: 'whatsapp', label: 'WhatsApp', description: 'Urgent alerts only — escalations and SLA breaches.', icon: <MessageCircle size={18} />, tone: 'bg-success-bg text-success' },
];

export function NotificationsSection({ user }: { user: User }): ReactElement {
  const { toast } = useToast();
  const updateCurrentUser = useAuthStore((s) => s.updateCurrentUser);
  const updateUser = useUserStore((s) => s.updateUser);
  const [prefs, setPrefs] = useState(user.notificationPrefs);
  const dirty = CHANNELS.some((c) => prefs[c.key] !== user.notificationPrefs[c.key]);
  const enabled = CHANNELS.filter((c) => prefs[c.key]).length;

  function save() {
    updateCurrentUser({ notificationPrefs: prefs });
    updateUser(user.id, { notificationPrefs: prefs });
    toast({ type: 'success', message: 'Notification preferences saved.' });
  }

  return (
    <SettingsSection
      title="Notification channels"
      description="In-app notifications are always on. Choose where else we should reach you."
      footer={
        <>
          <span className="mr-auto text-xs text-text-tertiary">{enabled} of {CHANNELS.length} channels on</span>
          <Button size="sm" leftIcon={<Save size={14} />} onClick={save} disabled={!dirty}>
            Save preferences
          </Button>
        </>
      }
    >
      <ul className="-my-2 divide-y divide-border-subtle">
        {CHANNELS.map((c) => (
          <li key={c.key} className="flex items-center gap-4 py-4">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${c.tone}`} aria-hidden="true">{c.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text-primary">{c.label}</p>
              <p className="mt-0.5 text-sm text-text-secondary">{c.description}</p>
            </div>
            <Switch checked={prefs[c.key]} onChange={(v) => setPrefs((p) => ({ ...p, [c.key]: v }))} label={`${c.label} notifications`} />
          </li>
        ))}
      </ul>
    </SettingsSection>
  );
}
