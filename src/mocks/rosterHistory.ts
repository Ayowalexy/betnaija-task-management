/**
 * Rolling mock roster around today (six weeks either side), so the roster's week and month
 * views have realistic shifts whatever the date. The hand-written ROSTER in ./roster stays as
 * the seed fixture's data; this only feeds the in-browser mock store.
 */
import { addDays, format, startOfWeek } from 'date-fns';
import type { Shift } from '../types/index.js';

interface Pattern {
  departmentId: string;
  userIds: string[];
  /** Weekday shifts, rotated across the team day by day. */
  slots: [string, string][];
  /** Saturday/Sunday cover, one person at a time (omit for weekday-only teams). */
  weekend?: [string, string];
  /** Include Saturday as a normal working day. */
  saturday?: boolean;
}

const PATTERNS: Pattern[] = [
  {
    departmentId: 'tech',
    userIds: ['u6', 'u7', 'u8'],
    slots: [['08:00', '16:00'], ['10:00', '18:00'], ['14:00', '22:00']],
    weekend: ['10:00', '16:00'],
  },
  { departmentId: 'hr', userIds: ['u9'], slots: [['09:00', '17:00']] },
  { departmentId: 'finance', userIds: ['u10', 'u12'], slots: [['08:00', '16:00'], ['09:00', '17:00']] },
  { departmentId: 'facilities', userIds: ['u11'], slots: [['07:00', '15:00']], saturday: true },
];

function build(): Shift[] {
  const firstMonday = addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), -42);
  const out: Shift[] = [];
  for (let d = 0; d < 7 * 13; d++) {
    const day = addDays(firstMonday, d);
    const date = format(day, 'yyyy-MM-dd');
    const dow = (day.getDay() + 6) % 7; // 0 = Monday … 6 = Sunday
    const week = Math.floor(d / 7);
    for (const p of PATTERNS) {
      const isWeekend = dow >= 5;
      if (isWeekend && !(p.saturday && dow === 5)) {
        if (!p.weekend) continue;
        const userId = p.userIds[(week + dow) % p.userIds.length];
        out.push({ id: `sh-r-${date}-${userId}`, userId, departmentId: p.departmentId, date, startTime: p.weekend[0], endTime: p.weekend[1] });
        continue;
      }
      p.userIds.forEach((userId, i) => {
        // Bigger teams give each person one weekday off a week, rotating.
        if (p.userIds.length > 1 && (week + i * 2) % 5 === dow) return;
        const [startTime, endTime] = p.slots[(i + d) % p.slots.length];
        out.push({ id: `sh-r-${date}-${userId}`, userId, departmentId: p.departmentId, date, startTime, endTime });
      });
    }
  }
  return out;
}

export const ROSTER_AROUND_TODAY: Shift[] = build();
