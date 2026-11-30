import type { ReactElement } from 'react';
import { format } from 'date-fns';
import { Badge, Modal } from '@/components/ui/index';
import type { AuditLogEntry } from '@/services/audit';
import { formatRole } from '@/lib/roles';
import { actionLabel, entityLabel } from '../labels';
import styles from './AuditLogPage.module.css';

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
      <div className={styles.detailTop}>
        <Badge dot variant={entry.outcome === 'success' ? 'success' : 'error'}>
          {entry.outcome === 'success' ? 'Succeeded' : 'Failed'} · HTTP {entry.statusCode}
        </Badge>
      </div>
      {entry.errorMessage && <p className={styles.error}>{entry.errorMessage}</p>}
      <dl className={styles.detailGrid}>
        {rows.map(([k, v]) => (
          <div key={k} className={styles.detailRow}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {entry.metadata?.files?.length ? (
        <p className={styles.detailNote}>Attachments: {entry.metadata.files.join(', ')}</p>
      ) : null}
      {hasBody && (
        <>
          <h4 className={styles.detailHeading}>Submitted data</h4>
          <p className={styles.detailNote}>Passwords, tokens and other secrets are redacted before they are stored.</p>
          <pre className={styles.json}>{JSON.stringify(body, null, 2)}</pre>
        </>
      )}
    </Modal>
  );
}
