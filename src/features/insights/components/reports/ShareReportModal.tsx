import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { formatDistanceToNow, format } from 'date-fns';
import { Copy, Link2, Ban } from 'lucide-react';
import { Badge, Button, Input, Modal, Select } from '@/components/ui/index';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useToast } from '@/hooks/useToast';
import { reportsApi, shareUrl } from '@/services/reports';
import type { ReportShare, SavedReport } from '@/services/reports';
import styles from './Reports.module.css';

const EXPIRY_OPTIONS = [
  { value: '1h', label: '1 hour' },
  { value: '24h', label: '24 hours' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'custom', label: 'Pick a date…' },
  { value: 'never', label: 'Never expires' },
];

const HOUR = 3600 * 1000;
const OFFSETS: Record<string, number> = { '1h': HOUR, '24h': 24 * HOUR, '7d': 7 * 24 * HOUR, '30d': 30 * 24 * HOUR, '90d': 90 * 24 * HOUR };

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface Props {
  report: SavedReport | null;
  onClose: () => void;
  onChanged?: () => void;
}

export function ShareReportModal({ report, onClose, onChanged }: Props): ReactElement {
  const { toast } = useToast();
  const [shares, setShares] = useState<ReportShare[]>([]);
  const [label, setLabel] = useState('');
  const [expiry, setExpiry] = useState('7d');
  const [customExpiry, setCustomExpiry] = useState(() => toLocalInput(new Date(Date.now() + 14 * 24 * HOUR)));
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<ReportShare | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ReportShare | null>(null);
  const [revoking, setRevoking] = useState(false);

  const load = useCallback(async () => {
    if (!report) return;
    try {
      setShares(await reportsApi.listShares(report.id));
    } catch {
      toast({ type: 'error', message: 'Failed to load share links.' });
    }
  }, [report, toast]);

  useEffect(() => {
    setCreated(null);
    setLabel('');
    setExpiry('7d');
    void load();
  }, [load]);

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(shareUrl(token));
      toast({ type: 'success', message: 'Link copied to clipboard.' });
    } catch {
      toast({ type: 'error', message: 'Copy failed — select the link and copy it manually.' });
    }
  }

  async function handleCreate() {
    if (!report) return;
    let expiresAt: string | null = null;
    if (expiry === 'custom') {
      const d = new Date(customExpiry);
      if (Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) {
        toast({ type: 'error', message: 'Choose an expiry in the future.' });
        return;
      }
      expiresAt = d.toISOString();
    } else if (expiry !== 'never') {
      expiresAt = new Date(Date.now() + OFFSETS[expiry]).toISOString();
    }
    setCreating(true);
    try {
      const share = await reportsApi.createShare(report.id, { label: label.trim() || null, expiresAt });
      setCreated(share);
      setLabel('');
      await load();
      onChanged?.();
      void copy(share.token);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to create link.' });
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke() {
    if (!report || !revokeTarget) return;
    setRevoking(true);
    try {
      await reportsApi.revokeShare(report.id, revokeTarget.id);
      toast({ type: 'success', message: 'Link revoked — it stops working immediately.' });
      if (created?.id === revokeTarget.id) setCreated(null);
      setRevokeTarget(null);
      await load();
      onChanged?.();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to revoke link.' });
    } finally {
      setRevoking(false);
    }
  }

  const statusBadge = (s: ReportShare) =>
    s.status === 'active' ? <Badge variant="success" size="sm" dot>Active</Badge>
      : s.status === 'expired' ? <Badge variant="warning" size="sm" dot>Expired</Badge>
        : <Badge variant="default" size="sm" dot>Revoked</Badge>;

  return (
    <>
      <Modal isOpen={!!report && !revokeTarget} onClose={onClose} title={`Share “${report?.name ?? ''}”`} size="lg">
        <p className={styles.groupHint}>
          Anyone with the link can view this report without signing in — read-only, showing live data for the report’s filters, until the link expires or you revoke it.
        </p>
        <div className={styles.shareForm}>
          <Input label="Who is it for? (optional)" placeholder="e.g. Board pack — Q3" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={200} />
          <Select label="Link expires after" options={EXPIRY_OPTIONS} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
          {expiry === 'custom' && (
            <div className={styles.shareFormFull} style={{ justifyContent: 'flex-start' }}>
              <Input type="datetime-local" label="Expires at" value={customExpiry} min={toLocalInput(new Date())} onChange={(e) => setCustomExpiry(e.target.value)} />
            </div>
          )}
          <div className={styles.shareFormFull}>
            <Button leftIcon={<Link2 size={14} />} onClick={handleCreate} loading={creating}>Create link</Button>
          </div>
        </div>

        {created && (
          <div className={styles.newLink} role="status">
            <p className={styles.newLinkTitle}>Link created and copied</p>
            <div className={styles.shareUrl}>
              <input readOnly value={shareUrl(created.token)} onFocus={(e) => e.currentTarget.select()} aria-label="Share link" />
              <Button size="sm" variant="secondary" leftIcon={<Copy size={13} />} onClick={() => copy(created.token)}>Copy</Button>
            </div>
          </div>
        )}

        <h4 className={styles.sectionTitle}>Links ({shares.length})</h4>
        <div className={styles.shareList}>
          {!shares.length && <p className={styles.groupHint}>No links yet.</p>}
          {shares.map((s) => (
            <div key={s.id} className={`${styles.shareItem} ${s.status !== 'active' ? styles.shareInactive : ''}`}>
              <div>
                <div className={styles.shareTitle}>{s.label || 'Untitled link'} {statusBadge(s)}</div>
                <div className={styles.shareMeta}>
                  {s.expiresAt
                    ? s.status === 'expired'
                      ? `Expired ${format(new Date(s.expiresAt), 'MMM d, yyyy HH:mm')}`
                      : `Expires ${format(new Date(s.expiresAt), 'MMM d, yyyy HH:mm')} (${formatDistanceToNow(new Date(s.expiresAt), { addSuffix: true })})`
                    : 'Never expires'}
                  {' · '}
                  {s.viewCount} view{s.viewCount === 1 ? '' : 's'}
                  {s.lastViewedAt && ` · last ${formatDistanceToNow(new Date(s.lastViewedAt), { addSuffix: true })}`}
                </div>
              </div>
              {s.status === 'active' && (
                <div className={styles.shareButtons}>
                  <Button size="sm" variant="ghost" leftIcon={<Copy size={13} />} onClick={() => copy(s.token)}>Copy</Button>
                  <Button size="sm" variant="ghost" leftIcon={<Ban size={13} />} onClick={() => setRevokeTarget(s)}>Revoke</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={handleRevoke}
        loading={revoking}
        danger
        title="Revoke share link?"
        description={`Anyone using “${revokeTarget?.label || 'this link'}” will immediately lose access. This can't be undone — you can always create a new link.`}
        confirmLabel="Revoke link"
      />
    </>
  );
}
