import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Mail, MessageSquare, MessageCircle, Save, Smartphone } from 'lucide-react';
import type { User } from '@/types/index';
import { Button, Switch } from '@/components/ui/index';
import { useToast } from '@/hooks/useToast';
import { useAuthStore } from '@/store/authStore';
import { useUserStore } from '@/store/userStore';
import { recordAudit } from '@/store/auditStore';
import { SettingsSection } from './SettingsSection';

type Channel = 'email' | 'teams' | 'whatsapp' | 'sms';
type Prefs = Record<Channel, boolean>;

const CHANNELS: { key: Channel; label: string; description: string; icon: ReactNode; tone: string }[] = [
  { key: 'email', label: 'Email', description: 'Ticket assignments, SLA warnings and replies, sent to your inbox.', icon: <Mail size={18} />, tone: 'bg-info-bg text-info' },
  { key: 'teams', label: 'Microsoft Teams', description: 'Posts in your department’s Teams channel.', icon: <MessageSquare size={18} />, tone: 'bg-primary-subtle text-primary' },
  { key: 'whatsapp', label: 'WhatsApp', description: 'Urgent alerts only — escalations and SLA breaches.', icon: <MessageCircle size={18} />, tone: 'bg-success-bg text-success' },
  { key: 'sms', label: 'SMS', description: 'Text messages for urgent alerts when you are away from your desk.', icon: <Smartphone size={18} />, tone: 'bg-warning-bg text-warning-text' },
];

const PHONE_CHANNELS: Channel[] = ['whatsapp', 'sms'];

function toPrefs(p: User['notificationPrefs']): Prefs {
  return { email: p.email, teams: p.teams, whatsapp: p.whatsapp, sms: p.sms ?? false };
}

export function NotificationsSection({ user }: { user: User }): ReactElement {
  const { toast } = useToast();
  const updateCurrentUser = useAuthStore((s) => s.updateCurrentUser);
  const updateUser = useUserStore((s) => s.updateUser);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Prefs>(() => toPrefs(user.notificationPrefs));
  const [prefs, setPrefs] = useState<Prefs>(saved);
  const dirty = CHANNELS.some((c) => prefs[c.key] !== saved[c.key]);
  const enabled = CHANNELS.filter((c) => prefs[c.key]).length;
  const needsPhone = !user.phoneNumber && PHONE_CHANNELS.some((k) => prefs[k]);

  async function save() {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 250));
    // The signed-in user and the user directory both carry the preferences.
    updateCurrentUser({ notificationPrefs: prefs });
    updateUser(user.id, { notificationPrefs: prefs });
    recordAudit({ action: 'update', entityType: 'profile', entityId: user.id, body: { notificationPrefs: prefs } });
    setSaved(prefs);
    setSaving(false);
    toast({ type: 'success', message: 'Notification preferences saved.' });
  }

  return (
    <SettingsSection
      title="Notification channels"
      description="In-app notifications are always on. Choose where else we should reach you."
      footer={
        <>
          <span className="mr-auto text-xs text-text-tertiary">{enabled} of {CHANNELS.length} channels on</span>
          <Button size="sm" leftIcon={<Save size={14} />} onClick={() => void save()} disabled={!dirty} loading={saving}>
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
      {needsPhone && (
        <p className="mt-4 rounded-md bg-warning-bg px-3 py-2 text-xs text-warning-text">
          Add a phone number under Personal info so WhatsApp and SMS alerts can reach you.
        </p>
      )}
    </SettingsSection>
  );
}
