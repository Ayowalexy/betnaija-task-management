import { cn } from '@/lib/cn';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2, Bell, Clock, CreditCard,
  Mail, MessageSquare, Phone, Smartphone,
  Upload, Eye, EyeOff, Save, Server, Send, ShieldCheck,
} from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Tabs, Button, Input } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { useToast } from '@/hooks/useToast';
import type { OrgSettings, SmtpEncryption } from '@/api/settings';
import { useSettings, useTestSmtp, useUpdateSettings, useUploadLogo } from '@/queries/settings';
import { useDepartments, useUpdateDepartmentSlas } from '@/queries/departments';

const TABS = [
  { id: 'general',       label: 'General' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'security',      label: 'Security' },
  { id: 'sla',           label: 'SLA Defaults' },
  { id: 'smtp',          label: 'SMTP' },
  { id: 'payments',      label: 'Payments' },
];
const TAB_IDS = TABS.map((t) => t.id);

type Provider = 'office365' | 'gmail' | 'custom';

const SMTP_PRESETS: Record<Provider, { host: string; port: string; encryption: SmtpEncryption }> = {
  office365: { host: 'smtp.office365.com', port: '587', encryption: 'tls' },
  gmail:     { host: 'smtp.gmail.com',     port: '587', encryption: 'tls' },
  custom:    { host: '',                   port: '587', encryption: 'tls' },
};

const SMTP_PROVIDER_LABELS: Record<Provider, { name: string; sub: string }> = {
  office365: { name: 'Microsoft 365',     sub: 'smtp.office365.com' },
  gmail:     { name: 'Google Workspace',  sub: 'smtp.gmail.com'     },
  custom:    { name: 'Custom SMTP',       sub: 'Enter your own host' },
};

const HOUR_MS = 60 * 60 * 1000;
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

interface SmtpForm {
  provider: Provider;
  host: string;
  port: string;
  encryption: SmtpEncryption;
  username: string;
  /** Blank keeps the saved password — the API never returns it. */
  password: string;
  senderName: string;
  senderEmail: string;
}

interface SlaRow {
  id: string;
  name: string;
  responseHours: number;
  resolutionHours: number;
  savedResponseHours: number;
  savedResolutionHours: number;
}

function toSmtpForm(s: OrgSettings['smtp']): SmtpForm {
  return {
    provider: s.provider ?? 'office365',
    host: s.host ?? '',
    port: s.port ? String(s.port) : '',
    encryption: s.encryption ?? 'tls',
    username: s.username ?? '',
    password: '',
    senderName: s.senderName ?? '',
    senderEmail: s.senderEmail ?? '',
  };
}

/* ── Reusable section card ──────────────────────────────── */
interface SectionCardProps {
  icon: ReactElement;
  title: string;
  description: string;
  children: ReactElement;
  onSave: () => void;
  saving?: boolean;
  saveDisabled?: boolean;
  saveLabel?: string;
}

function SectionCard({ icon, title, description, children, onSave, saving, saveDisabled, saveLabel = 'Save' }: SectionCardProps): ReactElement {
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
        <Button leftIcon={<Save size={14} />} onClick={onSave} loading={saving} disabled={saveDisabled}>{saveLabel}</Button>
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

function SectionDivider({ label }: { label: string }): ReactElement {
  return (
    <div className="flex items-center gap-3 text-text-tertiary text-xs font-semibold uppercase tracking-wider before:flex-1 before:h-px before:bg-border-default after:flex-1 after:h-px after:bg-border-default">
      <span>{label}</span>
    </div>
  );
}

function SecretToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }): ReactElement {
  return (
    // pointer-events-auto: the Input's icon slot ignores the pointer, but this toggle must be clickable.
    <button type="button" className="pointer-events-auto bg-transparent border-0 cursor-pointer text-text-tertiary flex items-center p-0 transition-colors duration-150 ease-ui hover:text-text-primary" onClick={onToggle} aria-label={shown ? 'Hide' : 'Show'}>
      {shown ? <EyeOff size={15} /> : <Eye size={15} />}
    </button>
  );
}

/* ── Page ───────────────────────────────────────────────── */
export function SettingsPage(): ReactElement {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = rawTab && TAB_IDS.includes(rawTab) ? rawTab : 'general';
  const setActiveTab = (tab: string) => setSearchParams(tab === 'general' ? {} : { tab }, { replace: true });

  const settingsQuery = useSettings();
  const settings = settingsQuery.data ?? null;
  const loadError = settingsQuery.isError && !settings ? settingsQuery.error.message : null;
  const departmentsQuery = useDepartments();
  const updateSettings = useUpdateSettings();
  const uploadLogo = useUploadLogo();
  const testSmtp = useTestSmtp();
  const updateSlas = useUpdateDepartmentSlas();
  // Which section's save button shows the spinner.
  const [savingSection, setSavingSection] = useState<string | null>(null);
  const saving = updateSettings.isPending ? savingSection : updateSlas.isPending ? 'sla' : null;

  // General
  const [orgName, setOrgName] = useState('');
  const logoUploading = uploadLogo.isPending;
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Notifications
  const [channels, setChannels] = useState<OrgSettings['notifChannels']>({ email: true, teams: false, sms: false, whatsapp: false });

  // SMTP
  const [smtp, setSmtp] = useState<SmtpForm>(toSmtpForm({ provider: null, host: null, port: null, encryption: null, username: null, password: null, senderName: null, senderEmail: null }));
  const [smtpShowPassword, setSmtpShowPassword] = useState(false);
  const [smtpTestEmail, setSmtpTestEmail] = useState('');
  const smtpTesting = testSmtp.isPending;

  // Payments
  const [mfaRequired, setMfaRequired] = useState(false);
  const [paystackPublicKey, setPaystackPublicKey] = useState('');
  const [paystackSecretKey, setPaystackSecretKey] = useState('');
  const [showSecret, setShowSecret] = useState(false);

  // SLA defaults (per department)
  const [slaRows, setSlaRows] = useState<SlaRow[] | null>(null);

  // Load the forms from the server copy on first load and whenever the saved values change
  // (after a save). Refetches that bring nothing new leave edits in progress alone. The logo URL
  // is left out: it is a signed link that changes on every fetch.
  const formSource = settings ? JSON.stringify({ ...settings, orgLogoUrl: null }) : null;
  useEffect(() => {
    if (!formSource) return;
    const saved = JSON.parse(formSource) as OrgSettings;
    setOrgName(saved.orgName ?? '');
    setChannels({ ...saved.notifChannels });
    setMfaRequired(!!saved.mfaRequired);
    setSmtp(toSmtpForm(saved.smtp));
    setPaystackPublicKey(saved.paystackPublicKey ?? '');
    setPaystackSecretKey('');
  }, [formSource]);

  // SLA rows follow the department list; a row the user is editing keeps its edits unless the
  // server value for it changed.
  const departmentList = departmentsQuery.data?.data;
  const departmentsFailed = departmentsQuery.isError && !departmentList;
  useEffect(() => {
    if (departmentsFailed) {
      setSlaRows([]);
      return;
    }
    if (!departmentList) return;
    setSlaRows((prev) =>
      departmentList.map((d) => {
        const responseHours = d.sla.responseTimeMs / HOUR_MS;
        const resolutionHours = d.sla.resolutionTimeMs / HOUR_MS;
        const old = prev?.find((r) => r.id === d.id);
        if (old && old.savedResponseHours === responseHours && old.savedResolutionHours === resolutionHours) return { ...old, name: d.name };
        return { id: d.id, name: d.name, responseHours, resolutionHours, savedResponseHours: responseHours, savedResolutionHours: resolutionHours };
      }),
    );
  }, [departmentList, departmentsFailed]);

  async function save(section: string, payload: Parameters<typeof updateSettings.mutateAsync>[0], message: string): Promise<void> {
    setSavingSection(section);
    try {
      await updateSettings.mutateAsync(payload);
      toast({ type: 'success', message });
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to save settings' });
    }
  }

  async function handleLogo(file: File | undefined): Promise<void> {
    if (!file) return;
    if (file.size > LOGO_MAX_BYTES) {
      toast({ type: 'error', message: 'The logo must be 2 MB or smaller.' });
      return;
    }
    try {
      await uploadLogo.mutateAsync(file);
      toast({ type: 'success', message: 'Logo updated' });
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to upload logo' });
    } finally {
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  }

  function selectSmtpProvider(provider: Provider): void {
    setSmtp((s) => ({ ...s, provider, ...SMTP_PRESETS[provider] }));
  }

  function smtpPayload() {
    return {
      provider: smtp.provider,
      host: smtp.host.trim(),
      port: smtp.port ? Number(smtp.port) : undefined,
      encryption: smtp.encryption,
      username: smtp.username.trim(),
      ...(smtp.password ? { password: smtp.password } : {}),
      senderName: smtp.senderName.trim(),
      ...(smtp.senderEmail.trim() ? { senderEmail: smtp.senderEmail.trim() } : {}),
    };
  }

  async function sendTestEmail(): Promise<void> {
    if (!smtpTestEmail) return;
    try {
      // Tests the form as it is now, including unsaved edits; a blank password uses the saved one.
      const res = await testSmtp.mutateAsync({ to: smtpTestEmail.trim(), smtp: smtpPayload() });
      toast({ type: 'success', message: res.message || `Test email sent to ${smtpTestEmail}` });
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to send test email' });
    }
  }

  function updateSla(id: string, field: 'responseHours' | 'resolutionHours', val: number): void {
    setSlaRows((prev) => prev?.map((s) => (s.id === id ? { ...s, [field]: val } : s)) ?? prev);
  }

  const changedSla = slaRows?.filter((r) => r.responseHours !== r.savedResponseHours || r.resolutionHours !== r.savedResolutionHours) ?? [];
  const slaInvalid = changedSla.some((r) => !(r.responseHours > 0) || !(r.resolutionHours > 0) || r.resolutionHours < r.responseHours);

  async function saveSla(): Promise<void> {
    if (!changedSla.length) return;
    let results: PromiseSettledResult<unknown>[];
    try {
      results = await updateSlas.mutateAsync(
        changedSla.map((r) => ({
          id: r.id,
          sla: { responseTimeMs: Math.round(r.responseHours * HOUR_MS), resolutionTimeMs: Math.round(r.resolutionHours * HOUR_MS) },
        })),
      );
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to save SLA defaults' });
      return;
    }
    // The refreshed department list marks saved rows as saved; failed rows keep their edits.
    const saved = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.length - saved;
    if (failed) toast({ type: 'error', message: `${failed} department${failed === 1 ? '' : 's'} could not be saved.` });
    else toast({ type: 'success', message: `SLA defaults saved for ${saved} department${saved === 1 ? '' : 's'}.` });
  }

  if (loadError) {
    return (
      <PageWrapper title="Settings" subtitle="Configure global platform settings">
        <EmptyState
          title="Settings could not be loaded"
          description={loadError}
          action={<Button variant="outline" size="sm" onClick={() => void settingsQuery.refetch()}>Try again</Button>}
        />
      </PageWrapper>
    );
  }

  if (!settings) {
    return (
      <PageWrapper title="Settings" subtitle="Configure global platform settings">
        <EmptyState title="Loading settings…" description="Please wait." />
      </PageWrapper>
    );
  }

  const channelsDirty = (Object.keys(channels) as (keyof typeof channels)[]).some((k) => channels[k] !== settings.notifChannels[k]);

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
          onSave={() => void save('general', { orgName: orgName.trim() }, 'General settings saved')}
          saving={saving === 'general'}
          saveDisabled={!orgName.trim() || orgName.trim() === settings.orgName}
        >
          <>
            <div className="w-full">
              <Input
                label="Organization Name"
                placeholder="FlowDesk Corp"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                error={!orgName.trim() ? 'Organization name is required' : undefined}
              />
            </div>
            <div>
              <span className="block text-sm font-medium text-text-primary mb-2">Organization Logo</span>
              <div className="flex items-center gap-4">
                {settings.orgLogoUrl && (
                  <img src={settings.orgLogoUrl} alt="Current logo" className="h-20 w-40 rounded-md border border-border-default bg-bg-subtle object-contain p-2" />
                )}
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={logoUploading}
                  className="group/logo-box flex flex-col items-center justify-center gap-2 w-40 h-20 border-2 border-dashed border-border-default rounded-md cursor-pointer bg-transparent transition-colors duration-150 ease-ui hover:border-primary hover:bg-primary-subtle disabled:cursor-wait disabled:opacity-60"
                >
                  <Upload size={22} className="text-text-tertiary group-hover/logo-box:text-primary" />
                  <span className="text-xs font-medium text-text-secondary">
                    {logoUploading ? 'Uploading…' : settings.orgLogoUrl ? 'Replace logo' : 'Click to upload logo'}
                  </span>
                  <span className="text-xs text-text-tertiary">PNG, SVG or JPG, max 2MB</span>
                </button>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => void handleLogo(e.target.files?.[0])}
                />
              </div>
            </div>
          </>
        </SectionCard>
      )}

      {activeTab === 'notifications' && (
        <SectionCard
          icon={<Bell size={20} />}
          title="Notification Channels"
          description="Choose which channels the platform may use. People pick their own channels from these on their profile."
          onSave={() => void save('notifs', { notifChannels: channels }, 'Notification channels saved')}
          saving={saving === 'notifs'}
          saveDisabled={!channelsDirty}
        >
          <div className="flex flex-col">
            <ToggleRow icon={<Mail size={16} />} label="Email" description="Send notifications by email (needs SMTP)" checked={channels.email} onChange={(v) => setChannels((c) => ({ ...c, email: v }))} />
            <ToggleRow icon={<MessageSquare size={16} />} label="Microsoft Teams" description="Post alerts to department Teams channels" checked={channels.teams} onChange={(v) => setChannels((c) => ({ ...c, teams: v }))} />
            <ToggleRow icon={<Phone size={16} />} label="WhatsApp" description="Push urgent notifications via WhatsApp" checked={channels.whatsapp} onChange={(v) => setChannels((c) => ({ ...c, whatsapp: v }))} />
            <ToggleRow icon={<Smartphone size={16} />} label="SMS" description="Text urgent alerts to people's phones" checked={channels.sms} onChange={(v) => setChannels((c) => ({ ...c, sms: v }))} />
          </div>
        </SectionCard>
      )}

      {activeTab === 'security' && (
        <SectionCard
          icon={<ShieldCheck size={20} />}
          title="Two-step sign-in"
          description="People can turn on an authenticator app from their profile. Require it here to make it mandatory for everyone."
          onSave={() => void save('security', { mfaRequired }, mfaRequired ? 'Two-step sign-in is now required' : 'Two-step sign-in is now optional')}
          saving={saving === 'security'}
          saveDisabled={mfaRequired === !!settings.mfaRequired}
        >
          <div className="flex flex-col">
            <ToggleRow
              icon={<Smartphone size={16} />}
              label="Require an authenticator app for everyone"
              description="Anyone without one is asked to set it up at their next sign-in. Nobody can turn it off while this is on."
              checked={mfaRequired}
              onChange={setMfaRequired}
            />
            {mfaRequired && !settings.mfaRequired && (
              <p className="mx-4 mb-3 mt-1 rounded-md bg-info-bg px-3 py-2 text-xs text-info-text">
                People already signed in stay signed in. They'll set up their app the next time they sign in. If someone
                loses their phone, reset their two-step sign-in from the Users page.
              </p>
            )}
          </div>
        </SectionCard>
      )}

      {activeTab === 'sla' && (
        <SectionCard
          icon={<Clock size={20} />}
          title="SLA Default Configuration"
          description="Default response and resolution windows per department. Request types can override them."
          onSave={() => void saveSla()}
          saving={saving === 'sla'}
          saveDisabled={!changedSla.length || slaInvalid}
          saveLabel={changedSla.length ? `Save ${changedSla.length} change${changedSla.length === 1 ? '' : 's'}` : 'Save All'}
        >
          <div className="flex flex-col">
            <div className="grid grid-cols-[1fr_130px_130px] gap-3 py-2 px-4 text-xs font-semibold text-text-tertiary uppercase tracking-wider border-b border-b-border-default">
              <span>Department</span>
              <span>Response (hrs)</span>
              <span>Resolution (hrs)</span>
            </div>
            {!slaRows ? (
              <p className="py-4 px-4 text-sm text-text-tertiary">Loading departments…</p>
            ) : slaRows.length === 0 ? (
              <p className="py-4 px-4 text-sm text-text-tertiary">No departments yet.</p>
            ) : (
              slaRows.map((row, i) => (
                <div key={row.id} className={cn('grid grid-cols-[1fr_130px_130px] gap-3 items-center py-3 px-4 border-b border-b-border-default last:border-b-0', i % 2 === 0 && 'bg-bg-subtle')}>
                  <span className="text-sm font-semibold text-text-primary">{row.name}</span>
                  <Input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={row.responseHours}
                    onChange={(e) => updateSla(row.id, 'responseHours', parseFloat(e.target.value) || 0)}
                    wrapperClassName="w-full"
                    aria-label={`${row.name} response hours`}
                  />
                  <Input
                    type="number"
                    step="1"
                    min="1"
                    value={row.resolutionHours}
                    onChange={(e) => updateSla(row.id, 'resolutionHours', parseFloat(e.target.value) || 0)}
                    wrapperClassName="w-full"
                    aria-label={`${row.name} resolution hours`}
                    error={row.resolutionHours < row.responseHours ? '≥ response' : undefined}
                  />
                </div>
              ))
            )}
          </div>
        </SectionCard>
      )}

      {activeTab === 'smtp' && (
        <SectionCard
          icon={<Server size={20} />}
          title="SMTP Configuration"
          description="Configure the outgoing mail server used for all platform notifications"
          onSave={() => void save('smtp', { smtp: smtpPayload() }, 'SMTP settings saved')}
          saving={saving === 'smtp'}
          saveLabel="Save SMTP Settings"
        >
          <>
            <div>
              <span className="block text-sm font-medium text-text-primary mb-2">Mail Provider</span>
              <div className="grid grid-cols-3 gap-3 mt-2">
                {(Object.keys(SMTP_PROVIDER_LABELS) as Provider[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={cn('flex flex-col gap-1 py-3 px-4 border-[1.5px] border-border-default rounded-md bg-bg-subtle cursor-pointer text-left transition-colors duration-150 ease-ui hover:border-primary hover:bg-primary-subtle', smtp.provider === key && 'border-primary bg-primary-subtle')}
                    onClick={() => selectSmtpProvider(key)}
                  >
                    <span className={cn('text-sm font-semibold text-text-primary', smtp.provider === key && 'text-primary')}>{SMTP_PROVIDER_LABELS[key].name}</span>
                    <span className="text-xs text-text-tertiary font-mono">{SMTP_PROVIDER_LABELS[key].sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_1fr] gap-4 items-start">
              <Input label="SMTP Host" placeholder="smtp.example.com" value={smtp.host} onChange={(e) => setSmtp((s) => ({ ...s, host: e.target.value }))} />
              <Input label="Port" type="number" placeholder="587" value={smtp.port} onChange={(e) => setSmtp((s) => ({ ...s, port: e.target.value }))} wrapperClassName="w-full" />
            </div>

            <div className="w-full">
              <span className="block text-sm font-medium text-text-primary mb-2">Encryption</span>
              <select
                className="w-full py-[9px] px-3 border border-border-default rounded-md text-sm text-text-primary bg-bg-elevated select-chevron cursor-pointer focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--color-primary-subtle)] pr-8"
                value={smtp.encryption}
                onChange={(e) => setSmtp((s) => ({ ...s, encryption: e.target.value as SmtpEncryption }))}
                aria-label="Encryption"
              >
                <option value="tls">STARTTLS (recommended)</option>
                <option value="ssl">SSL / TLS</option>
                <option value="none">None</option>
              </select>
            </div>

            <div className="w-full">
              <Input label="Username / Account Email" type="email" placeholder="notifications@bet9ja.com" value={smtp.username} onChange={(e) => setSmtp((s) => ({ ...s, username: e.target.value }))} />
            </div>
            <div className="w-full">
              <Input
                label="Password / App Password"
                type={smtpShowPassword ? 'text' : 'password'}
                placeholder={settings.smtp.passwordSet ? 'Saved — leave blank to keep it' : '••••••••••••••••'}
                autoComplete="new-password"
                value={smtp.password}
                onChange={(e) => setSmtp((s) => ({ ...s, password: e.target.value }))}
                rightIcon={<SecretToggle shown={smtpShowPassword} onToggle={() => setSmtpShowPassword((s) => !s)} />}
              />
              <p className="text-xs text-text-tertiary mt-1">For Gmail, use an App Password instead of your account password.</p>
            </div>

            <SectionDivider label="Sender Identity" />
            <div className="grid grid-cols-[1fr_1fr] gap-4 items-start">
              <Input label="Sender Name" placeholder="Bet9ja Support" value={smtp.senderName} onChange={(e) => setSmtp((s) => ({ ...s, senderName: e.target.value }))} />
              <Input label="Sender Email" type="email" placeholder="no-reply@bet9ja.com" value={smtp.senderEmail} onChange={(e) => setSmtp((s) => ({ ...s, senderEmail: e.target.value }))} />
            </div>

            <SectionDivider label="Send Test Email" />
            <div className="flex items-end gap-3">
              <Input
                type="email"
                placeholder="recipient@example.com"
                value={smtpTestEmail}
                onChange={(e) => setSmtpTestEmail(e.target.value)}
                wrapperClassName="flex-1"
                aria-label="Test recipient"
              />
              <Button variant="outline" leftIcon={<Send size={14} />} onClick={() => void sendTestEmail()} disabled={smtpTesting || !smtpTestEmail} loading={smtpTesting}>
                {smtpTesting ? 'Sending…' : 'Send Test'}
              </Button>
            </div>
          </>
        </SectionCard>
      )}

      {activeTab === 'payments' && (
        <SectionCard
          icon={<CreditCard size={20} />}
          title="Paystack"
          description="API keys used to take card payments on tickets"
          onSave={() =>
            void save(
              'payments',
              { paystackPublicKey: paystackPublicKey.trim(), ...(paystackSecretKey.trim() ? { paystackSecretKey: paystackSecretKey.trim() } : {}) },
              'Paystack keys saved',
            )
          }
          saving={saving === 'payments'}
          saveDisabled={paystackPublicKey.trim() === (settings.paystackPublicKey ?? '') && !paystackSecretKey.trim()}
          saveLabel="Save Keys"
        >
          <>
            <Input label="Public Key" placeholder="pk_live_…" value={paystackPublicKey} onChange={(e) => setPaystackPublicKey(e.target.value)} spellCheck={false} />
            <Input
              label="Secret Key"
              type={showSecret ? 'text' : 'password'}
              autoComplete="new-password"
              spellCheck={false}
              placeholder={settings.paystackSecretKeySet ? `Saved (${settings.paystackSecretKeyHint ?? '…'}) — leave blank to keep it` : 'sk_live_…'}
              value={paystackSecretKey}
              onChange={(e) => setPaystackSecretKey(e.target.value)}
              rightIcon={<SecretToggle shown={showSecret} onToggle={() => setShowSecret((s) => !s)} />}
              hint="Stored encrypted. It is never shown again after saving."
            />
          </>
        </SectionCard>
      )}
    </PageWrapper>
  );
}
