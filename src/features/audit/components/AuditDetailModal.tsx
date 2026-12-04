import type { ReactElement } from 'react';
import { format } from 'date-fns';
import { Badge, Modal } from '@/components/ui/index';
import type { AuditLogEntry } from '@/services/audit';
import { formatRole } from '@/lib/roles';
import { actionLabel, entityLabel } from '../labels';

export function AuditDetailModal({ entry, onClose }: { entry: AuditLogEntry | null; onClose: () => void }): ReactElement | null {
  if (!entry) return null;
  const rows: [string, string][] = [
    ['When', format(new Date(entry.createdAt), 'EEEE, MMM d, yyyy · HH:mm:ss')],
    ['User', entry.actorName ? `${entry.actorName} <${entry.actorEmail ?? ''}>` : entry.actorEmail ?? 'Anonymous'],
    ['Role', entry.actorRole ? formatRole(entry.actorRole) : '—'],
    ['Department', entry.departmentName ?? '—'],
    ['Record', `${entityLabel(entry.entityType)}${entry.entityId ? ` · ${entry.entityId}` : ''}`],
    ['Request', `${entry.method} ${entry.path}`],
    ['IP address', entry.ipAddress ?? '—'],
    ['Device', entry.userAgent ?? '—'],
  ];
  const body = entry.metadata?.body;
  const hasBody = body && Object.keys(body).length > 0;

  return (
    <Modal isOpen onClose={onClose} title={actionLabel(entry.entityType, entry.action)} size="lg">
      <div className="mb-3">
        <Badge dot variant={entry.outcome === 'success' ? 'success' : 'error'}>
          {entry.outcome === 'success' ? 'Succeeded' : 'Failed'} · HTTP {entry.statusCode}
        </Badge>
      </div>
      {entry.errorMessage && <p className="py-2 px-3 rounded-md bg-error-bg text-error-text text-sm mb-3">{entry.errorMessage}</p>}
      <dl className="grid gap-0 m-0 border border-border-default rounded-md overflow-hidden">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[130px_1fr] border-b border-b-border-subtle last:border-b-0 [&_dt]:py-2 [&_dt]:px-3 [&_dt]:text-xs [&_dt]:font-semibold [&_dt]:text-text-secondary [&_dt]:bg-bg-subtle [&_dd]:m-0 [&_dd]:py-2 [&_dd]:px-3 [&_dd]:text-sm [&_dd]:text-text-primary [&_dd]:[word-break:break-word]">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {entry.metadata?.files?.length ? (
        <p className="my-2 mx-0 text-xs text-text-secondary">Attachments: {entry.metadata.files.join(', ')}</p>
      ) : null}
      {hasBody && (
        <>
          <h4 className="text-sm font-semibold mt-5 mb-1">Submitted data</h4>
          <p className="my-2 mx-0 text-xs text-text-secondary">Passwords, tokens and other secrets are redacted before they are stored.</p>
          <pre className="m-0 p-3 max-h-75 overflow-auto rounded-md bg-bg-subtle border border-border-default font-mono text-xs text-text-primary">{JSON.stringify(body, null, 2)}</pre>
        </>
      )}
    </Modal>
  );
}
