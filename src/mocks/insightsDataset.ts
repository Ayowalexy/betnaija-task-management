/**
 * Synthetic, deterministic activity history for the Insights / Reports screens.
 *
 * The hand-written mocks (TICKETS etc.) are a few dozen records pinned to June 2026 — far too
 * thin, and in the wrong time window, for "last 30 days"-style analytics. This generator builds
 * ~12 months of plausible activity ending *today*, using the real mock departments, request
 * types, people and utilities, with a seeded PRNG so the numbers are stable across reloads.
 */
import { DEPARTMENTS } from './departments';
import { USERS } from './users';
import { UTILITIES } from './utilities';
import type { TicketPriority } from '../types/index';

export interface SynthTicket {
  id: string;
  title: string;
  status: string;
  priority: TicketPriority;
  departmentId: string;
  requestTypeId: string | null;
  requestTypeName: string;
  assigneeId: string | null;
  requestorId: string;
  createdAt: number;
  resolvedAt: number | null;
  closedAt: number | null;
  slaDeadline: number;
}

export interface SynthTransfer { at: number; ticketId: string; fromDeptId: string; toDeptId: string }
export interface SynthUtilityRequest { createdAt: number; departmentId: string; utilityName: string; status: string }
export interface SynthPayment { at: number; departmentId: string; amount: number; status: string; method: string }

export interface InsightsDataset {
  tickets: SynthTicket[];
  transfers: SynthTransfer[];
  utilityRequests: SynthUtilityRequest[];
  payments: SynthPayment[];
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(rand: () => number, items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r <= 0) return item;
  }
  return items[items.length - 1][0];
}

const HOUR_WEIGHTS = [1, 1, 1, 1, 1, 2, 4, 8, 14, 16, 15, 13, 10, 12, 14, 13, 11, 8, 5, 4, 3, 2, 1, 1];
const DOW_WEIGHTS = [3, 14, 15, 14, 13, 11, 4]; // Sun..Sat
const DEPT_WEIGHTS: Record<string, number> = { tech: 45, hr: 18, finance: 22, facilities: 15 };

let cache: { day: number; data: InsightsDataset } | null = null;

export function getInsightsDataset(): InsightsDataset {
  const today = new Date();
  const dayKey = Math.floor(today.getTime() / DAY);
  if (cache && cache.day === dayKey) return cache.data;

  const rand = mulberry32(9026);
  const now = today.getTime();
  const start = now - 380 * DAY;

  const tickets: SynthTicket[] = [];
  const transfers: SynthTransfer[] = [];
  const membersOf = (deptId: string) =>
    USERS.filter((u) => u.departmentId === deptId && u.role !== 'analyst').map((u) => u.id);
  const requestors = USERS.filter((u) => u.role !== 'analyst').map((u) => u.id);

  let seq = 0;
  for (let day = start; day < now; day += DAY) {
    const date = new Date(day);
    const dow = date.getDay();
    // gentle growth over the year plus a weekday shape
    const growth = 0.7 + 0.6 * ((day - start) / (now - start));
    const expected = (DOW_WEIGHTS[dow] / 13) * 5.5 * growth;
    const count = Math.max(0, Math.round(expected + (rand() - 0.5) * 3));

    for (let i = 0; i < count; i++) {
      const hour = pickWeighted(rand, HOUR_WEIGHTS.map((w, h) => [h, w] as [number, number]));
      const createdAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, Math.floor(rand() * 60)).getTime();
      if (createdAt > now) continue;

      const dept = pickWeighted(rand, DEPARTMENTS.map((d) => [d, DEPT_WEIGHTS[d.id] ?? 10] as [typeof d, number]));
      const useCustom = rand() < 0.12 || dept.requestTypes.length === 0;
      const rt = useCustom ? null : dept.requestTypes[Math.floor(rand() * dept.requestTypes.length)];
      const priority: TicketPriority = rt
        ? rt.priority
        : pickWeighted(rand, [['low', 3], ['medium', 5], ['high', 2], ['critical', 1]] as [TicketPriority, number][]);
      const slaMs = rt?.sla.resolutionTimeMs ?? dept.sla.resolutionTimeMs;
      const slaDeadline = createdAt + slaMs;

      const members = [...membersOf(dept.id), dept.headId];
      const ageDays = (now - createdAt) / DAY;
      // Only fresh tickets sit unassigned; anything older has been picked up.
      const assigneeId = ageDays > 4 || rand() < 0.6 ? members[Math.floor(rand() * members.length)] : null;
      const requestorId = requestors[Math.floor(rand() * requestors.length)];

      // Resolution: most tickets resolve, usually within SLA; older tickets are almost always done.
      const resolveChance = ageDays > 30 ? 0.99 : ageDays > 14 ? 0.93 : ageDays > 3 ? 0.75 : 0.35;
      let status = 'open';
      let resolvedAt: number | null = null;
      let closedAt: number | null = null;
      const roll = rand();
      if (roll < 0.04) {
        status = 'rejected';
      } else if (assigneeId && roll < resolveChance) {
        const withinSla = rand() < (priority === 'critical' ? 0.72 : 0.86);
        const duration = withinSla ? slaMs * (0.15 + rand() * 0.8) : slaMs * (1.05 + rand() * 1.8);
        resolvedAt = createdAt + duration;
        if (resolvedAt > now) {
          resolvedAt = null;
          status = 'in_progress';
        } else {
          status = rand() < 0.55 && now - resolvedAt > 2 * DAY ? 'closed' : 'resolved';
          if (status === 'closed') closedAt = resolvedAt + rand() * 2 * DAY;
        }
      } else if (assigneeId) {
        status = pickWeighted(rand, [['in_progress', 6], ['pending', 2], ['escalated', 1]]);
      }

      const id = `syn-${(++seq).toString(36).padStart(5, '0')}`;
      tickets.push({
        id,
        title: rt ? `${rt.name} — ${dept.name}` : `Ad-hoc request — ${dept.name}`,
        status,
        priority,
        departmentId: dept.id,
        requestTypeId: rt?.id ?? null,
        requestTypeName: rt?.name ?? 'Other',
        assigneeId,
        requestorId,
        createdAt,
        resolvedAt,
        closedAt,
        slaDeadline,
      });

      if (rand() < 0.05) {
        const others = DEPARTMENTS.filter((d) => d.id !== dept.id);
        const from = others[Math.floor(rand() * others.length)];
        transfers.push({ at: createdAt + rand() * 6 * HOUR, ticketId: id, fromDeptId: from.id, toDeptId: dept.id });
      }
    }
  }

  const utilityRequests: SynthUtilityRequest[] = [];
  for (let day = start; day < now; day += DAY) {
    const n = Math.round(rand() * 3);
    for (let i = 0; i < n; i++) {
      const util = UTILITIES[Math.floor(rand() * UTILITIES.length)];
      const managing = DEPARTMENTS.find((d) => d.utilityIds.includes(util.id)) ?? DEPARTMENTS[0];
      const age = (now - day) / DAY;
      const status = age < 2
        ? pickWeighted(rand, [['pending', 5], ['approved', 3], ['rejected', 1]])
        : pickWeighted(rand, [['completed', 9], ['approved', 2], ['rejected', 2], ['cancelled', 1]]);
      utilityRequests.push({ createdAt: day + rand() * DAY * 0.9, departmentId: managing.id, utilityName: util.name, status });
    }
  }

  const payments: SynthPayment[] = tickets
    .filter((t) => t.departmentId === 'finance' && t.resolvedAt && rand() < 0.45)
    .map((t) => ({
      at: t.resolvedAt! + rand() * DAY,
      departmentId: t.departmentId,
      amount: Math.round((20_000 + rand() * 480_000) / 500) * 500,
      status: pickWeighted(rand, [['completed', 8], ['pending', 1], ['failed', 1]]),
      method: pickWeighted(rand, [['bank_transfer', 6], ['paystack', 3], ['cash', 1]]),
    }))
    .filter((p) => p.at < now);

  const data = { tickets, transfers, utilityRequests, payments };
  cache = { day: dayKey, data };
  return data;
}
