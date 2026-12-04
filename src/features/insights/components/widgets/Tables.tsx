import { cn } from '@/lib/cn';
import type { ReactElement } from 'react';
import type { AgentRow, BreachRow, DepartmentRow, RequestorRow, RequestTypeRow, TransferRow } from '@/services/insights';
import { fmtHours, fmtNumber, humanize } from '../../format';
import { BarCell, Card, CompliancePill, Empty } from './Card';

export function DepartmentTable({ data }: { data: DepartmentRow[] }): ReactElement {
  const max = Math.max(0, ...data.map((d) => d.created));
  return (
    <Card title="Department scorecard" subtitle="Every department side by side for the selected period" span="wide">
      {!data.length ? (
        <Empty />
      ) : (
        <div className="overflow-x-auto my-0 -mx-2">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
            <thead>
              <tr>
                <th>Department</th>
                <th>Created</th>
                <th className="text-right! whitespace-nowrap">Resolved</th>
                <th className="text-right! whitespace-nowrap">Open now</th>
                <th className="text-right! whitespace-nowrap">Breached</th>
                <th className="text-right! whitespace-nowrap">Escalated</th>
                <th className="text-right! whitespace-nowrap">Rejected</th>
                <th className="text-right! whitespace-nowrap">Avg resolution</th>
                <th className="text-right! whitespace-nowrap">SLA compliance</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.departmentId}>
                  <td className="font-semibold">{d.department}</td>
                  <td><BarCell value={d.created} max={max} label={fmtNumber(d.created)} /></td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(d.resolved)}</td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(d.open)}</td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(d.breached)}</td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(d.escalated)}</td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(d.rejected)}</td>
                  <td className="text-right! whitespace-nowrap">{fmtHours(d.avgResolutionHours)}</td>
                  <td className="text-right! whitespace-nowrap"><CompliancePill value={d.complianceRate} /></td>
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
        <div className="overflow-x-auto my-0 -mx-2">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
            <thead>
              <tr>
                <th>Request type</th>
                {showDepartment && <th>Department</th>}
                <th>Tickets</th>
                <th className="text-right! whitespace-nowrap">Breached</th>
                <th className="text-right! whitespace-nowrap">Avg resolution</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={`${r.requestTypeId ?? r.requestType}-${r.department}`}>
                  <td className="font-semibold">{r.requestType}</td>
                  {showDepartment && <td className="text-text-secondary">{r.department ?? '—'}</td>}
                  <td><BarCell value={r.count} max={max} label={fmtNumber(r.count)} /></td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(r.breached)}</td>
                  <td className="text-right! whitespace-nowrap">{fmtHours(r.avgResolutionHours)}</td>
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
        <div className="overflow-x-auto my-0 -mx-2">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
            <thead>
              <tr>
                <th>Assignee</th>
                <th>Department</th>
                <th className="text-right! whitespace-nowrap">Assigned</th>
                <th>Resolved</th>
                <th className="text-right! whitespace-nowrap">Open now</th>
                <th className="text-right! whitespace-nowrap">Breached</th>
                <th className="text-right! whitespace-nowrap">Avg resolution</th>
                <th className="text-right! whitespace-nowrap">SLA</th>
              </tr>
            </thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.userId}>
                  <td className="font-semibold">{a.name}</td>
                  <td className="text-text-secondary">{a.department ?? '—'}</td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(a.assigned)}</td>
                  <td><BarCell value={a.resolved} max={max} label={fmtNumber(a.resolved)} /></td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(a.open)}</td>
                  <td className="text-right! whitespace-nowrap">{fmtNumber(a.breached)}</td>
                  <td className="text-right! whitespace-nowrap">{fmtHours(a.avgResolutionHours)}</td>
                  <td className="text-right! whitespace-nowrap"><CompliancePill value={a.complianceRate} /></td>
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
        <div className="overflow-x-auto my-0 -mx-2">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
            <thead>
              <tr><th>Name</th><th>Department</th><th>Tickets</th></tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.userId}>
                  <td className="font-semibold">{r.name}</td>
                  <td className="text-text-secondary">{r.department ?? '—'}</td>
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
        <div className="overflow-x-auto my-0 -mx-2">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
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
        <div className="overflow-x-auto my-0 -mx-2">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
            <thead>
              <tr>
                <th>Ticket</th><th>Department</th><th>Assignee</th><th>Priority</th><th>Status</th>
                <th className="text-right! whitespace-nowrap">Over by</th>
              </tr>
            </thead>
            <tbody>
              {data.map((b) => (
                <tr key={b.ticketId}>
                  <td>
                    {onOpen ? (
                      <button type="button" className="bg-transparent border-0 p-0 text-primary [font:inherit] cursor-pointer text-left hover:underline" onClick={() => onOpen(b.ticketId)}>{b.title}</button>
                    ) : (
                      b.title
                    )}
                  </td>
                  <td className="text-text-secondary">{b.department}</td>
                  <td className="text-text-secondary">{b.assignee ?? 'Unassigned'}</td>
                  <td>{humanize(b.priority)}</td>
                  <td>{humanize(b.status)}</td>
                  <td className={cn('text-right! whitespace-nowrap', 'font-semibold')}>{fmtHours(b.hoursOverdue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
