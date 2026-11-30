import type { User } from '@/types/index';

export const SAMPLE_HEADERS = ['Email', 'Name', 'Date', 'Start Time', 'End Time'] as const;

export interface ParsedShiftRow {
  rowNumber: number; // 1-based spreadsheet row, header is row 1
  email: string;
  name: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  userId: string | null;
  error: string | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

function normaliseHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z]/g, '');
}

const HEADER_ALIASES: Record<string, keyof Pick<ParsedShiftRow, 'email' | 'name' | 'date' | 'startTime' | 'endTime'>> = {
  email: 'email',
  emailaddress: 'email',
  name: 'name',
  fullname: 'name',
  date: 'date',
  shiftdate: 'date',
  starttime: 'startTime',
  start: 'startTime',
  from: 'startTime',
  endtime: 'endTime',
  end: 'endTime',
  to: 'endTime',
};

/** Accepts a JS Date (SheetJS cellDates), an ISO / D/M/Y string, or an Excel serial number. */
export function toIsoDate(v: unknown): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  }
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  if (typeof v === 'string') {
    const s = v.trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
    // Day-first, as used in Nigeria: 03/11/2026 = 3 November
    m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  }
  return null;
}

/** Accepts "9:00", "09:00", "9:00 AM", a Date (time cell) or an Excel day-fraction. */
export function toHHMM(v: unknown): string | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return `${pad(v.getHours())}:${pad(v.getMinutes())}`;
  if (typeof v === 'number' && v >= 0 && v < 1) {
    const mins = Math.round(v * 24 * 60);
    return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`;
  }
  if (typeof v === 'string') {
    const m = v.trim().match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*(am|pm)?$/i);
    if (!m) return null;
    let h = +m[1];
    const min = +m[2];
    const ap = m[3]?.toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    if (h > 23 || min > 59) return null;
    return `${pad(h)}:${pad(min)}`;
  }
  return null;
}

/** Maps raw sheet rows onto shifts and validates each against the department's members. */
export function parseRosterRows(rows: Record<string, unknown>[], members: User[]): ParsedShiftRow[] {
  const byEmail = new Map(members.map((m) => [m.email.toLowerCase(), m]));
  const seen = new Set<string>();
  return rows
    .map((raw, i) => {
      const r: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(raw)) {
        const key = HEADER_ALIASES[normaliseHeader(k)];
        if (key) r[key] = v;
      }
      return { r, rowNumber: i + 2 };
    })
    .filter(({ r }) => Object.values(r).some((v) => v !== '' && v !== null && v !== undefined))
    .map(({ r, rowNumber }) => {
      const email = String(r.email ?? '').trim().toLowerCase();
      const member = byEmail.get(email);
      const date = toIsoDate(r.date);
      const startTime = toHHMM(r.startTime);
      const endTime = toHHMM(r.endTime);
      let error: string | null = null;
      if (!email) error = 'Missing email';
      else if (!member) error = 'Not a member of your department';
      else if (member.status !== 'active') error = 'User is disabled';
      else if (!date) error = 'Date must be YYYY-MM-DD';
      else if (!startTime) error = 'Start time must be HH:MM';
      else if (!endTime) error = 'End time must be HH:MM';
      else if (endTime <= startTime) error = 'End time must be after start time';
      const key = `${email}|${date}|${startTime}|${endTime}`;
      if (!error && seen.has(key)) error = 'Duplicate of an earlier row';
      seen.add(key);
      return {
        rowNumber,
        email,
        name: member?.name ?? String(r.name ?? ''),
        date: date ?? String(r.date ?? ''),
        startTime: startTime ?? String(r.startTime ?? ''),
        endTime: endTime ?? String(r.endTime ?? ''),
        userId: member?.id ?? null,
        error,
      };
    });
}
