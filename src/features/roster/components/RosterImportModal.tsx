import { cn } from '@/lib/cn';
import { useEffect, useRef, useState } from 'react';
import type { DragEvent, ReactElement } from 'react';
import { addDays, format, startOfWeek } from 'date-fns';
import { Download, FileSpreadsheet, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button, Modal } from '@/components/ui/index';
import { useToast } from '@/hooks/useToast';
import { usersApi } from '@/api/users';
import { rosterApi, rowErrors } from '@/api/roster';
import type { User } from '@/types/index';
import { parseRosterRows, SAMPLE_HEADERS } from '../rosterImport';
import type { ParsedShiftRow } from '../rosterImport';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  departmentId: string;
  departmentName?: string;
  onImported: () => void;
  /** Week the sample sheet is dated for (defaults to next week). */
  sampleWeekStart?: Date;
}

const MAX_ROWS = 1000;

export function RosterImportModal({ isOpen, onClose, departmentId, departmentName, onImported, sampleWeekStart }: Props): ReactElement {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [members, setMembers] = useState<User[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedShiftRow[]>([]);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setRows([]);
    setFileName(null);
    setMembersError(null);
    let cancelled = false;
    // Every member (disabled ones too) so a disabled person's row says so rather than "not a member".
    usersApi.list({ departmentId, limit: 1000 })
      .then((r) => { if (!cancelled) setMembers(r.data); })
      .catch((err: unknown) => {
        if (!cancelled) setMembersError(err instanceof Error ? err.message : 'Could not load your team members.');
      });
    return () => { cancelled = true; };
  }, [isOpen, departmentId]);

  const valid = rows.filter((r) => !r.error);
  const invalid = rows.length - valid.length;

  /** Sample pre-filled with this department's real people and next week's Monday–Friday. */
  async function downloadSample() {
    const XLSX = await import('xlsx');
    const monday = sampleWeekStart ?? startOfWeek(addDays(new Date(), 7), { weekStartsOn: 1 });
    const people = members.filter((m) => m.status === 'active').slice(0, 3);
    const examples = (people.length ? people : [{ email: 'jane.doe@bet9ja.com', name: 'Jane Doe' } as User]).flatMap((m, i) =>
      Array.from({ length: 5 }, (_, d) => ({
        Email: m.email,
        Name: m.name,
        Date: format(addDays(monday, d), 'yyyy-MM-dd'),
        'Start Time': i % 2 === 0 ? '08:00' : '14:00',
        'End Time': i % 2 === 0 ? '16:00' : '22:00',
      })),
    );
    const wb = XLSX.utils.book_new();
    const shifts = XLSX.utils.json_to_sheet(examples, { header: [...SAMPLE_HEADERS] });
    shifts['!cols'] = [{ wch: 30 }, { wch: 22 }, { wch: 12 }, { wch: 11 }, { wch: 11 }];
    XLSX.utils.book_append_sheet(wb, shifts, 'Shifts');
    const help = XLSX.utils.aoa_to_sheet([
      ['Column', 'Required', 'Format', 'Notes'],
      ['Email', 'Yes', 'name@bet9ja.com', 'Must belong to someone in your department (see the Team sheet)'],
      ['Name', 'No', 'Text', 'For your reference only — matching is done by email'],
      ['Date', 'Yes', 'YYYY-MM-DD (or DD/MM/YYYY)', 'One row per person per shift'],
      ['Start Time', 'Yes', 'HH:MM, 24-hour', 'e.g. 08:00'],
      ['End Time', 'Yes', 'HH:MM, 24-hour', 'Must be after the start time, e.g. 16:00'],
      [],
      ['Only the first sheet is imported. Delete the example rows and add your own.'],
    ]);
    help['!cols'] = [{ wch: 12 }, { wch: 10 }, { wch: 28 }, { wch: 70 }];
    XLSX.utils.book_append_sheet(wb, help, 'Instructions');
    const team = XLSX.utils.json_to_sheet(members.filter((m) => m.status === 'active').map((m) => ({ Name: m.name, Email: m.email })));
    team['!cols'] = [{ wch: 26 }, { wch: 32 }];
    XLSX.utils.book_append_sheet(wb, team, 'Team');
    XLSX.writeFile(wb, `roster-template${departmentName ? `-${departmentName.replace(/\W+/g, '-').toLowerCase()}` : ''}.xlsx`);
  }

  async function handleFile(file: File) {
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      toast({ type: 'error', message: 'Upload an .xlsx, .xls or .csv file.' });
      return;
    }
    setParsing(true);
    setFileName(file.name);
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: true });
      if (raw.length > MAX_ROWS) {
        toast({ type: 'error', message: `That file has ${raw.length} rows — import at most ${MAX_ROWS} at a time.` });
        setRows([]);
        return;
      }
      const parsed = parseRosterRows(raw, members);
      if (!parsed.length) toast({ type: 'error', message: 'No shift rows found. Check the column headers match the sample.' });
      setRows(parsed);
    } catch {
      toast({ type: 'error', message: "Couldn't read that file. Is it a valid spreadsheet?" });
      setRows([]);
    } finally {
      setParsing(false);
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) void handleFile(f);
  }

  /**
   * One all-or-nothing call. If the server rejects any row nothing is saved, and its per-row
   * errors (indexed into the rows we sent) are written back onto those rows.
   */
  async function handleImport() {
    if (!valid.length) return;
    setImporting(true);
    try {
      const { created } = await rosterApi.importShifts(
        departmentId,
        valid.map((r) => ({ userId: r.userId!, date: r.date, startTime: r.startTime, endTime: r.endTime })),
      );
      toast({ type: 'success', message: `Imported ${created} shift${created === 1 ? '' : 's'}.` });
      onImported();
      onClose();
    } catch (err) {
      const byIndex = rowErrors(err);
      if (byIndex.size) {
        const sent = new Map(valid.map((r, i) => [r, byIndex.get(i) ?? null]));
        setRows((prev) => prev.map((r) => (sent.has(r) && sent.get(r) ? { ...r, error: sent.get(r)! } : r)));
        toast({
          type: 'error',
          message: `Nothing was imported — ${byIndex.size} row${byIndex.size === 1 ? '' : 's'} need fixing (see below).`,
        });
      } else {
        toast({ type: 'error', message: err instanceof Error ? err.message : 'Import failed — nothing was saved.' });
      }
    } finally {
      setImporting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={importing ? () => {} : onClose}
      title="Import roster from Excel"
      size="lg"
      closeOnBackdrop={!importing}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={importing}>Cancel</Button>
          <Button onClick={() => void handleImport()} disabled={!valid.length || importing || !!membersError} loading={importing}>
            {importing ? 'Importing…' : `Import ${valid.length} shift${valid.length === 1 ? '' : 's'}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {membersError && (
          <p className="m-0 rounded-md border border-error-border bg-error-bg py-2 px-3 text-sm text-error-text" role="alert">{membersError}</p>
        )}
        <div className="flex items-center gap-3 flex-wrap py-3 px-4 rounded-md bg-primary-subtle border border-primary-200">
          <FileSpreadsheet size={20} aria-hidden="true" className="text-primary shrink-0" />
          <div className="flex-1 min-w-50 flex flex-col gap-0.5 text-sm text-text-primary [&_span]:text-xs [&_span]:text-text-secondary">
            <strong>Start from the sample sheet</strong>
            <span>Columns: {SAMPLE_HEADERS.join(' · ')}. Pre-filled with your team’s emails and the following week’s dates.</span>
          </div>
          <Button variant="outline" size="sm" leftIcon={<Download size={14} />} onClick={() => void downloadSample()}>
            Download sample
          </Button>
        </div>

        <div
          className={cn('flex flex-col items-center justify-center gap-1 py-8 px-4 border-2 border-dashed border-border-default rounded-lg cursor-pointer text-center transition-colors duration-100 ease-ui hover:border-primary hover:bg-primary-subtle hover:outline-none focus-visible:border-primary focus-visible:bg-primary-subtle focus-visible:outline-none', dragOver && 'border-primary bg-primary-subtle outline-none')}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
          role="button"
          tabIndex={0}
        >
          <Upload size={28} aria-hidden="true" className="text-text-tertiary" />
          <p className="m-0 text-sm font-medium text-text-primary">{parsing ? 'Reading file…' : fileName ?? 'Drag your .xlsx / .csv here, or click to choose'}</p>
          <p className="m-0 text-xs text-text-tertiary">Only the first sheet is read · up to {MAX_ROWS} rows</p>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = '';
            }}
          />
        </div>

        {rows.length > 0 && (
          <>
            <div className="flex gap-4 text-sm">
              <span className="inline-flex items-center gap-1 text-success-text font-medium"><CheckCircle2 size={14} aria-hidden="true" /> {valid.length} ready</span>
              {invalid > 0 && <span className="inline-flex items-center gap-1 text-error-text font-medium"><AlertCircle size={14} aria-hidden="true" /> {invalid} with problems (skipped)</span>}
            </div>
            <div className="max-h-80 overflow-auto border border-border-default rounded-md">
              <table className="w-full border-collapse text-sm [&_th]:sticky [&_th]:top-0 [&_th]:bg-bg-subtle [&_th]:text-left [&_th]:py-2 [&_th]:px-3 [&_th]:text-xs [&_th]:text-text-secondary [&_th]:border-b [&_th]:border-b-border-default [&_td]:py-2 [&_td]:px-3 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:align-top">
                <thead>
                  <tr><th>Row</th><th>Person</th><th>Date</th><th>Time</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.rowNumber}-${r.email}-${r.date}`} className={r.error ? 'bg-error-bg' : undefined}>
                      <td className="text-text-tertiary text-xs">{r.rowNumber}</td>
                      <td>
                        <div>{r.name || '—'}</div>
                        <div className="text-text-tertiary text-xs">{r.email || '—'}</div>
                      </td>
                      <td>{r.date || '—'}</td>
                      <td>{r.startTime}–{r.endTime}</td>
                      <td>{r.error ? <span className="inline-flex items-center gap-1 text-error-text font-medium">{r.error}</span> : <span className="inline-flex items-center gap-1 text-success-text font-medium">Ready</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
