import { cn } from '@/lib/cn';
import { useState } from 'react';
import type { ReactElement } from 'react';
import {
  Building2, Bell, Clock,
  Mail, MessageSquare, Phone,
  Upload, Eye, EyeOff, Save, Server, Send,
} from 'lucide-react';
import { PageWrapper } from '../../../components/layout/PageWrapper.js';
import { Tabs, Button, Input } from '../../../components/ui/index.js';
import { useToast } from '../../../hooks/useToast.js';
import { DEPARTMENTS } from '../../../mocks/departments.js';

const TABS = [
  { id: 'general',       label: 'General' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'sla',           label: 'SLA Defaults' },
  { id: 'smtp',          label: 'SMTP' },
];

type SmtpProvider = 'office365' | 'gmail' | 'custom';
type SmtpEncryption = 'tls' | 'ssl' | 'none';

const SMTP_PRESETS: Record<SmtpProvider, { host: string; port: string; encryption: SmtpEncryption }> = {
  office365: { host: 'smtp.office365.com', port: '587', encryption: 'tls' },
  gmail:     { host: 'smtp.gmail.com',     port: '587', encryption: 'tls' },
  custom:    { host: '',                   port: '587', encryption: 'tls' },
};

const SMTP_PROVIDER_LABELS: Record<SmtpProvider, { name: string; sub: string }> = {
  office365: { name: 'Microsoft 365',     sub: 'smtp.office365.com' },
  gmail:     { name: 'Google Workspace',  sub: 'smtp.gmail.com'     },
  custom:    { name: 'Custom SMTP',       sub: 'Enter your own host' },
};

/* ── Reusable section card ──────────────────────────────── */
interface SectionCardProps {
  icon: ReactElement;
  title: string;
  description: string;
  children: ReactElement;
  onSave: () => void;
  saving?: boolean;
  saveLabel?: string;
}

function SectionCard({ icon, title, description, children, onSave, saving, saveLabel = 'Save' }: SectionCardProps): ReactElement {
  return (
    <div className="bg-bg-elevated border border-border-default rounded-lg max-w-160 overflow-hidden shadow-(--shadow-sm)">
      <div className="flex items-start gap-4 py-5 px-6 border-b border-b-border-default bg-bg-subtle">
        <span className="flex items-center justify-center w-10 h-10 bg-primary-subtle text-primary rounded-md shrink-0" aria-hidden="true">{icon}</span>
        <div>
          <h3 className="text-base font-semibold text-text-primary mb-1">{title}</h3>
          <p className="text-sm text-text-tertiary m-0">{description}</p>
        </div>
      </div>
      <div className="p-6 flex flex-col gap-5">{children}</div>
      <div className="flex justify-end py-4 px-6 border-t border-t-border-default bg-bg-subtle">
        <Button leftIcon={<Save size={14} />} onClick={onSave} loading={saving}>{saveLabel}</Button>
      </div>
    </div>
  );
}

/* ── CSS-only toggle ────────────────────────────────────── */
interface ToggleRowProps {
  icon: ReactElement;
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

function ToggleRow({ icon, label, description, checked, onChange }: ToggleRowProps): ReactElement {
  return (
    <label className="flex items-center justify-between min-h-14 py-0 px-1 cursor-pointer border-b border-b-border-default last:border-b-0">
      <span className="flex items-center gap-3">
        <span className="flex items-center justify-center w-9 h-9 bg-bg-subtle rounded-md text-text-secondary shrink-0" aria-hidden="true">{icon}</span>
        <span>
          <span className="block text-sm font-medium text-text-primary">{label}</span>
          <span className="block text-xs text-text-tertiary">{description}</span>
        </span>
      </span>
      <span className={cn('relative inline-flex items-center w-10.5 h-6 rounded-[12px] bg-border-default transition-colors duration-150 ease-ui shrink-0', checked && 'bg-primary')}>
        <input
          type="checkbox"
          className="absolute opacity-0 w-0 h-0"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-label={label}
        />
        <span className={cn('absolute left-[3px] size-4.5 rounded-full bg-bg-elevated shadow-[0_1px_3px_rgba(0,0,0,0.2)] transition-transform duration-150 ease-ui', checked && 'translate-x-4.5')} />
      </span>
    </label>
  );
}

/* ── Page ───────────────────────────────────────────────── */
export function SettingsPage(): ReactElement {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('general');
  const [orgName, setOrgName] = useState('Bet9ja');
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifTeams, setNotifTeams] = useState(true);
  const [notifWhatsapp, setNotifWhatsapp] = useState(false);
  const [slaValues, setSlaValues] = useState(
    DEPARTMENTS.map((d) => ({
      id: d.id,
      name: d.name,
      responseHours: d.sla.responseTimeMs / (1000 * 60 * 60),
      resolutionHours: d.sla.resolutionTimeMs / (1000 * 60 * 60),
    }))
  );

  function updateSla(id: string, field: 'responseHours' | 'resolutionHours', val: number): void {
    setSlaValues((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: val } : s)));
  }

  // ── SMTP state ───────────────────────────────────────────────────────────
  const [smtpProvider, setSmtpProvider] = useState<SmtpProvider>('office365');
  const [smtpHost, setSmtpHost] = useState(SMTP_PRESETS.office365.host);
  const [smtpPort, setSmtpPort] = useState(SMTP_PRESETS.office365.port);
  const [smtpEncryption, setSmtpEncryption] = useState<SmtpEncryption>(SMTP_PRESETS.office365.encryption);
  const [smtpUsername, setSmtpUsername] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [smtpShowPassword, setSmtpShowPassword] = useState(false);
  const [smtpSenderName, setSmtpSenderName] = useState('');
  const [smtpSenderEmail, setSmtpSenderEmail] = useState('');
  const [smtpTestEmail, setSmtpTestEmail] = useState('');
  const [smtpTesting, setSmtpTesting] = useState(false);

  function selectSmtpProvider(provider: SmtpProvider): void {
    setSmtpProvider(provider);
    const preset = SMTP_PRESETS[provider];
    setSmtpHost(preset.host);
    setSmtpPort(preset.port);
    setSmtpEncryption(preset.encryption);
  }

  async function sendTestEmail(): Promise<void> {
    if (!smtpTestEmail) return;
    setSmtpTesting(true);
    await new Promise((r) => setTimeout(r, 1200));
    setSmtpTesting(false);
    toast({ type: 'success', message: `Test email sent to ${smtpTestEmail}` });
  }

  return (
    <PageWrapper title="Settings" subtitle="Configure global platform settings">
      <div className="mb-6">
        <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {activeTab === 'general' && (
        <SectionCard
          icon={<Building2 size={20} />}
          title="Organization Settings"
          description="Manage your organization's name and branding"
          onSave={() => toast({ type: 'success', message: 'General settings saved' })}
        >
          <>
            <div className="w-full">
              <Input label="Organization Name" placeholder="FlowDesk Corp" value={orgName} onChange={(e) => setOrgName(e.target.value)} />
            </div>
            <div>
              <span className="block text-sm font-medium text-text-primary mb-2">Organization Logo</span>
              <div className="group/logo-box flex flex-col items-center justify-center gap-2 w-40 h-20 border-2 border-dashed border-border-default rounded-md cursor-pointer transition-colors duration-150 ease-ui hover:border-primary hover:bg-primary-subtle">
                <Upload size={22} className="text-text-tertiary group-hover/logo-box:text-primary" />
                <span className="text-xs font-medium text-text-secondary">Click to upload logo</span>
                <span className="text-xs text-text-tertiary">PNG, SVG or JPG, max 2MB</span>
              </div>
            </div>
          </>
        </SectionCard>
      )}

      {activeTab === 'notifications' && (
        <SectionCard
          icon={<Bell size={20} />}
          title="Notification Channels"
          description="Choose how your team receives platform notifications"
          onSave={() => toast({ type: 'success', message: 'Notification preferences saved' })}
        >
          <div className="flex flex-col">
            <ToggleRow icon={<Mail size={16} />} label="Email" description="Receive notifications via email" checked={notifEmail} onChange={setNotifEmail} />
            <ToggleRow icon={<MessageSquare size={16} />} label="Microsoft Teams" description="Send alerts to Teams channels" checked={notifTeams} onChange={setNotifTeams} />
            <ToggleRow icon={<Phone size={16} />} label="WhatsApp" description="Push notifications via WhatsApp" checked={notifWhatsapp} onChange={setNotifWhatsapp} />
          </div>
        </SectionCard>
      )}

      {activeTab === 'sla' && (
        <SectionCard
          icon={<Clock size={20} />}
          title="SLA Default Configuration"
          description="Set default response and resolution windows per department"
          onSave={() => toast({ type: 'success', message: 'SLA defaults saved' })}
          saveLabel="Save All"
        >
          <div className="flex flex-col">
            <div className="grid grid-cols-[1fr_130px_130px] gap-3 py-2 px-4 text-xs font-semibold text-text-tertiary uppercase tracking-wider border-b border-b-border-default">
              <span>Department</span>
              <span>Response (hrs)</span>
              <span>Resolution (hrs)</span>
            </div>
            {slaValues.map((row, i) => (
              <div key={row.id} className={cn('grid grid-cols-[1fr_130px_130px] gap-3 items-center py-3 px-4 border-b border-b-border-default last:border-b-0', i % 2 === 0 && 'bg-bg-subtle')}>
                <span className="text-sm font-semibold text-text-primary">{row.name}</span>
                <Input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={row.responseHours}
                  onChange={(e) => updateSla(row.id, 'responseHours', parseFloat(e.target.value) || 0)}
                  wrapperClassName={'w-full'}
                />
                <Input
                  type="number"
                  step="1"
                  min="1"
                  value={row.resolutionHours}
                  onChange={(e) => updateSla(row.id, 'resolutionHours', parseFloat(e.target.value) || 0)}
                  wrapperClassName={'w-full'}
                />
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {activeTab === 'smtp' && (
        <SectionCard
          icon={<Server size={20} />}
          title="SMTP Configuration"
          description="Configure the outgoing mail server used for all platform notifications"
          onSave={() => toast({ type: 'success', message: 'SMTP settings saved' })}
          saveLabel="Save SMTP Settings"
        >
          <>
            {/* Provider presets */}
            <div>
              <span className="block text-sm font-medium text-text-primary mb-2">Mail Provider</span>
              <div className="grid grid-cols-3 gap-3 mt-2">
                {(Object.keys(SMTP_PROVIDER_LABELS) as SmtpProvider[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={cn('flex flex-col gap-1 py-3 px-4 border-[1.5px] border-border-default rounded-md bg-bg-subtle cursor-pointer text-left transition-colors duration-150 ease-ui hover:border-primary hover:bg-primary-subtle', smtpProvider === key && 'border-primary bg-primary-subtle')}
                    onClick={() => selectSmtpProvider(key)}
                  >
                    <span className={cn('text-sm font-semibold text-text-primary', smtpProvider === key && 'text-primary')}>{SMTP_PROVIDER_LABELS[key].name}</span>
                    <span className="text-xs text-text-tertiary font-mono">{SMTP_PROVIDER_LABELS[key].sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Host + Port */}
            <div className="grid grid-cols-[1fr_1fr] gap-4 items-start">
              <Input
                label="SMTP Host"
                placeholder="smtp.example.com"
                value={smtp.host}
                onChange={(e) => setSmtp((s) => ({ ...s, host: e.target.value }))}
              />
              <Input
                label="Port"
                type="number"
                placeholder="587"
                value={smtp.port}
                onChange={(e) => setSmtp((s) => ({ ...s, port: e.target.value }))}
                wrapperClassName={'w-full'}
              />
            </div>

            {/* Encryption */}
            <div className="w-full">
              <span className="block text-sm font-medium text-text-primary mb-2">Encryption</span>
              <select
                className="w-full py-[9px] px-3 border border-border-default rounded-md text-sm text-text-primary bg-bg-elevated select-chevron cursor-pointer focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--color-primary-subtle)] pr-8"
                value={smtp.encryption}
                onChange={(e) => setSmtp((s) => ({ ...s, encryption: e.target.value as SmtpEncryption }))}
              >
                <option value="tls">STARTTLS (recommended)</option>
                <option value="ssl">SSL / TLS</option>
                <option value="none">None</option>
              </select>
            </div>

            {/* Auth credentials */}
            <div className="w-full">
              <Input
                label="Username / Account Email"
                type="email"
                placeholder="notifications@bet9ja.com"
                value={smtp.username}
                onChange={(e) => setSmtp((s) => ({ ...s, username: e.target.value }))}
              />
            </div>
            <div className="w-full">
              <Input
                label="Password / App Password"
                type={smtpShowPassword ? 'text' : 'password'}
                placeholder="••••••••••••••••"
                value={smtp.password}
                onChange={(e) => setSmtp((s) => ({ ...s, password: e.target.value }))}
                rightIcon={
                  <button type="button" className="bg-transparent border-0 cursor-pointer text-text-tertiary flex items-center p-0 transition-colors duration-150 ease-ui hover:text-text-primary" onClick={() => setSmtpShowPassword((s) => !s)} aria-label={smtpShowPassword ? 'Hide' : 'Show'}>
                    {smtpShowPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                }
              />
              <p className="text-xs text-text-tertiary mt-1">For Gmail, use an App Password instead of your account password.</p>
            </div>

            {/* Sender identity */}
            <div className="flex items-center gap-3 text-text-tertiary text-xs font-semibold uppercase tracking-wider before:flex-1 before:h-px before:bg-border-default after:flex-1 after:h-px after:bg-border-default">
              <span>Sender Identity</span>
            </div>
            <div className="grid grid-cols-[1fr_1fr] gap-4 items-start">
              <Input
                label="Sender Name"
                placeholder="Bet9ja Support"
                value={smtp.senderName}
                onChange={(e) => setSmtp((s) => ({ ...s, senderName: e.target.value }))}
              />
              <Input
                label="Sender Email"
                type="email"
                placeholder="no-reply@bet9ja.com"
                value={smtp.senderEmail}
                onChange={(e) => setSmtp((s) => ({ ...s, senderEmail: e.target.value }))}
              />
            </div>

            {/* Test email */}
            <div className="flex items-center gap-3 text-text-tertiary text-xs font-semibold uppercase tracking-wider before:flex-1 before:h-px before:bg-border-default after:flex-1 after:h-px after:bg-border-default">
              <span>Send Test Email</span>
            </div>
            <div className="flex items-end gap-3">
              <Input
                label=""
                type="email"
                placeholder="recipient@example.com"
                value={smtpTestEmail}
                onChange={(e) => setSmtpTestEmail(e.target.value)}
                wrapperClassName={'flex-1'}
              />
              <Button
                variant="outline"
                leftIcon={<Send size={14} />}
                onClick={sendTestEmail}
                disabled={saving.smtpTest || !smtpTestEmail}
              >
                {saving.smtpTest ? 'Sending…' : 'Send Test'}
              </Button>
            </div>
          </>
        </SectionCard>
      )}
    </PageWrapper>
  );
}
