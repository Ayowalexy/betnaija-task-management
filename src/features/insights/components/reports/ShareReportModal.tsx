import { cn } from '@/lib/cn';
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { formatDistanceToNow, format } from 'date-fns';
import { Copy, Link2, Ban } from 'lucide-react';
import { Badge, Button, Input, Modal, Select } from '@/components/ui/index';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useToast } from '@/hooks/useToast';
import { shareUrl } from '@/api/reports';
import { useCreateReportShare, useReportShares, useRevokeReportShare } from '@/queries/reports';
import type { ReportShare, SavedReport } from '@/api/reports';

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
}

export function ShareReportModal({ report, onClose }: Props): ReactElement {
  const { toast } = useToast();
  const reportId = report?.id;
  const sharesQuery = useReportShares(reportId);
  const shares = sharesQuery.data ?? [];
  const createShare = useCreateReportShare();
  const revokeShare = useRevokeReportShare();
  const creating = createShare.isPending;
  const revoking = revokeShare.isPending;
  const [label, setLabel] = useState('');
  const [expiry, setExpiry] = useState('7d');
  const [customExpiry, setCustomExpiry] = useState(() => toLocalInput(new Date(Date.now() + 14 * 24 * HOUR)));
  const [created, setCreated] = useState<ReportShare | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ReportShare | null>(null);

  // A different report starts with a clean form.
  useEffect(() => {
    setCreated(null);
    setLabel('');
    setExpiry('7d');
  }, [reportId]);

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
    try {
      const share = await createShare.mutateAsync({ id: report.id, payload: { label: label.trim() || null, expiresAt } });
      setCreated(share);
      setLabel('');
      void copy(share.token);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to create link.' });
    }
  }

  async function handleRevoke() {
    if (!report || !revokeTarget) return;
    try {
      await revokeShare.mutateAsync({ id: report.id, shareId: revokeTarget.id });
      toast({ type: 'success', message: 'Link revoked — it stops working immediately.' });
      if (created?.id === revokeTarget.id) setCreated(null);
      setRevokeTarget(null);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to revoke link.' });
    }
  }

  const statusBadge = (s: ReportShare) =>
    s.status === 'active' ? <Badge variant="success" size="sm" dot>Active</Badge>
      : s.status === 'expired' ? <Badge variant="warning" size="sm" dot>Expired</Badge>
        : <Badge variant="default" size="sm" dot>Revoked</Badge>;

  return (
    <>
      <Modal isOpen={!!report && !revokeTarget} onClose={onClose} title={`Share “${report?.name ?? ''}”`} size="lg">
        <p className="text-xs text-text-secondary mb-3">
          Anyone with the link can view this report without signing in — read-only, showing live data for the report’s filters, until the link expires or you revoke it.
        </p>
        <div className="grid grid-cols-[1fr_180px] gap-3 items-end [@media(max-width:640px)]:grid-cols-[1fr]">
          <Input label="Who is it for? (optional)" placeholder="e.g. Board pack — Q3" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={200} />
          <Select label="Link expires after" options={EXPIRY_OPTIONS} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
          {expiry === 'custom' && (
            <div className="col-span-full flex justify-end gap-2 justify-start">
              <Input type="datetime-local" label="Expires at" value={customExpiry} min={toLocalInput(new Date())} onChange={(e) => setCustomExpiry(e.target.value)} />
            </div>
          )}
          <div className="col-span-full flex justify-end gap-2">
            <Button leftIcon={<Link2 size={14} />} onClick={handleCreate} loading={creating}>Create link</Button>
          </div>
        </div>

        {created && (
          <div className="p-3 rounded-md bg-success-bg border border-success-border mt-4" role="status">
            <p className="text-sm font-semibold text-success-text mb-2">Link created and copied</p>
            <div className="col-span-full flex gap-2 [&_input]:flex-1 [&_input]:min-w-0 [&_input]:h-8 [&_input]:py-0 [&_input]:px-2 [&_input]:font-mono [&_input]:text-xs [&_input]:border [&_input]:border-border-default [&_input]:rounded-sm [&_input]:bg-bg-subtle [&_input]:text-text-primary">
              <input readOnly value={shareUrl(created.token)} onFocus={(e) => e.currentTarget.select()} aria-label="Share link" />
              <Button size="sm" variant="secondary" leftIcon={<Copy size={13} />} onClick={() => copy(created.token)}>Copy</Button>
            </div>
          </div>
        )}

        <h4 className="text-sm font-semibold text-text-primary mt-5">Links ({shares.length})</h4>
        <div className="flex flex-col gap-2 mt-5">
          {sharesQuery.isPending && !!reportId ? (
            <p className="text-xs text-text-secondary mb-3">Loading links…</p>
          ) : sharesQuery.isError ? (
            <div className="flex items-center gap-3 mb-3">
              <p className="text-xs text-text-secondary flex-1">{sharesQuery.error.message}</p>
              <Button size="sm" variant="outline" onClick={() => void sharesQuery.refetch()}>Try again</Button>
            </div>
          ) : !shares.length && <p className="text-xs text-text-secondary mb-3">No links yet.</p>}
          {shares.map((s) => (
            <div key={s.id} className={cn('grid grid-cols-[1fr_auto] gap-y-2 gap-x-3 items-center p-3 border border-border-default rounded-md', s.status !== 'active' && 'opacity-60')}>
              <div>
                <div className="text-sm font-medium text-text-primary flex gap-2 items-center">{s.label || 'Untitled link'} {statusBadge(s)}</div>
                <div className="text-xs text-text-secondary col-[1]">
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
                <div className="flex gap-1">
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
