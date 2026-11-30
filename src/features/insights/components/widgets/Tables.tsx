import type { ReactElement } from 'react';
import type { AgentRow, BreachRow, DepartmentRow, RequestorRow, RequestTypeRow, TransferRow } from '@/services/insights';
import { fmtHours, fmtNumber, humanize } from '../../format';
import { BarCell, Card, CompliancePill, Empty } from './Card';
import styles from '../Insights.module.css';

export function DepartmentTable({ data }: { data: DepartmentRow[] }): ReactElement {
  const max = Math.max(0, ...data.map((d) => d.created));
  return (
    <Card title="Department scorecard" subtitle="Every department side by side for the selected period" span="wide">
      {!data.length ? (
        <Empty />
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Department</th>
                <th>Created</th>
                <th className={styles.num}>Resolved</th>
                <th className={styles.num}>Open now</th>
                <th className={styles.num}>Breached</th>
                <th className={styles.num}>Escalated</th>
                <th className={styles.num}>Rejected</th>
                <th className={styles.num}>Avg resolution</th>
                <th className={styles.num}>SLA compliance</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.departmentId}>
                  <td className={styles.strong}>{d.department}</td>
                  <td><BarCell value={d.created} max={max} label={fmtNumber(d.created)} /></td>
                  <td className={styles.num}>{fmtNumber(d.resolved)}</td>
                  <td className={styles.num}>{fmtNumber(d.open)}</td>
                  <td className={styles.num}>{fmtNumber(d.breached)}</td>
                  <td className={styles.num}>{fmtNumber(d.escalated)}</td>
                  <td className={styles.num}>{fmtNumber(d.rejected)}</td>
                  <td className={styles.num}>{fmtHours(d.avgResolutionHours)}</td>
                  <td className={styles.num}><CompliancePill value={d.complianceRate} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function RequestTypeTable({ data, showDepartment }: { data: RequestTypeRow[]; showDepartment: boolean }): ReactElement {
  const max = Math.max(0, ...data.map((d) => d.count));
  return (
    <Card title="Top request types" subtitle="What people ask for most">
      {!data.length ? (
        <Empty />
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Request type</th>
                {showDepartment && <th>Department</th>}
                <th>Tickets</th>
                <th className={styles.num}>Breached</th>
                <th className={styles.num}>Avg resolution</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={`${r.requestTypeId ?? r.requestType}-${r.department}`}>
                  <td className={styles.strong}>{r.requestType}</td>
                  {showDepartment && <td className={styles.muted}>{r.department ?? '—'}</td>}
                  <td><BarCell value={r.count} max={max} label={fmtNumber(r.count)} /></td>
                  <td className={styles.num}>{fmtNumber(r.breached)}</td>
                  <td className={styles.num}>{fmtHours(r.avgResolutionHours)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function AgentTable({ data, title }: { data: AgentRow[]; title: string }): ReactElement {
  const max = Math.max(0, ...data.map((d) => d.resolved));
  return (
    <Card title={title} subtitle="Workload, throughput and SLA per assignee" span="wide">
      {!data.length ? (
        <Empty>No assigned tickets in this period.</Empty>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Assignee</th>
                <th>Department</th>
                <th className={styles.num}>Assigned</th>
                <th>Resolved</th>
                <th className={styles.num}>Open now</th>
                <th className={styles.num}>Breached</th>
                <th className={styles.num}>Avg resolution</th>
                <th className={styles.num}>SLA</th>
              </tr>
            </thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.userId}>
                  <td className={styles.strong}>{a.name}</td>
                  <td className={styles.muted}>{a.department ?? '—'}</td>
                  <td className={styles.num}>{fmtNumber(a.assigned)}</td>
                  <td><BarCell value={a.resolved} max={max} label={fmtNumber(a.resolved)} /></td>
                  <td className={styles.num}>{fmtNumber(a.open)}</td>
                  <td className={styles.num}>{fmtNumber(a.breached)}</td>
                  <td className={styles.num}>{fmtHours(a.avgResolutionHours)}</td>
                  <td className={styles.num}><CompliancePill value={a.complianceRate} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function RequestorTable({ data }: { data: RequestorRow[] }): ReactElement {
  const max = Math.max(0, ...data.map((d) => d.ticketCount));
  return (
    <Card title="Top requestors" subtitle="Who raises the most tickets">
      {!data.length ? (
        <Empty />
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Name</th><th>Department</th><th>Tickets</th></tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.userId}>
                  <td className={styles.strong}>{r.name}</td>
                  <td className={styles.muted}>{r.department ?? '—'}</td>
                  <td><BarCell value={r.ticketCount} max={max} label={fmtNumber(r.ticketCount)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function TransfersTable({ data }: { data: TransferRow[] }): ReactElement {
  const max = Math.max(0, ...data.map((d) => d.count));
  return (
    <Card title="Transfer flows" subtitle="Tickets re-routed between departments">
      {!data.length ? (
        <Empty>No transfers in this period.</Empty>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>From</th><th>To</th><th>Transfers</th></tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={`${t.from}-${t.to}`}>
                  <td>{t.from}</td>
                  <td>{t.to}</td>
                  <td><BarCell value={t.count} max={max} label={fmtNumber(t.count)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function BreachesTable({ data, onOpen }: { data: BreachRow[]; onOpen?: (ticketId: string) => void }): ReactElement {
  return (
    <Card title="Worst SLA breaches" subtitle="Tickets furthest past their resolution deadline" span="wide">
      {!data.length ? (
        <Empty>No SLA breaches in this period.</Empty>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Ticket</th><th>Department</th><th>Assignee</th><th>Priority</th><th>Status</th>
                <th className={styles.num}>Over by</th>
              </tr>
            </thead>
            <tbody>
              {data.map((b) => (
                <tr key={b.ticketId}>
                  <td>
                    {onOpen ? (
                      <button type="button" className={styles.link} onClick={() => onOpen(b.ticketId)}>{b.title}</button>
                    ) : (
                      b.title
                    )}
                  </td>
                  <td className={styles.muted}>{b.department}</td>
                  <td className={styles.muted}>{b.assignee ?? 'Unassigned'}</td>
                  <td>{humanize(b.priority)}</td>
                  <td>{humanize(b.status)}</td>
                  <td className={`${styles.num} ${styles.strong}`}>{fmtHours(b.hoursOverdue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
