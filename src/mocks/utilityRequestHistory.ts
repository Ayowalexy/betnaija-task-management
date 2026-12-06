/**
 * Synthetic utility-request history for the mock build: ~2½ months of bookings around today,
 * generated with a seeded PRNG so it's stable across reloads. Gives the list real status-tab
 * counts and more than one page, the way the seeded API database does.
 */
import { format } from 'date-fns';
import type { UtilityRequest, UtilityRequestLogEntry, UtilityRequestStatus } from '../types/index.js';
import { DEPARTMENTS } from './departments.js';
import { UTILITIES } from './utilities.js';

const DAY = 24 * 3600_000;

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

const pick = <T,>(rand: () => number, items: readonly T[]): T => items[Math.floor(rand() * items.length)];
const pad = (n: number) => String(n).padStart(2, '0');

const REQUESTORS = ['u2', 'u3', 'u4', 'u6', 'u7', 'u8', 'u9', 'u10', 'u11', 'u12'];

const DETAILS: Record<string, string[]> = {
  'util-meeting-rooms': [
    'Weekly sprint planning with the platform team.',
    'Interview panel for the senior analyst role — three candidates back to back.',
    'Vendor walkthrough of the new payroll integration.',
    'Quarterly budget review with the finance leads.',
    'Onboarding session for this month’s new hires.',
    'Incident post-mortem for last week’s payment gateway outage.',
  ],
  'util-pool-cars': [
    'Bank visit in Victoria Island to sign the new facility documents.',
    'Airport pickup for the visiting auditors (MMIA, arrivals).',
    'Delivering replacement POS terminals to the Ikeja shops.',
    'Site inspection at the Lekki retail outlet.',
  ],
  'util-av-equipment': [
    'Town hall in the main hall — need the projector and a mic.',
    'Agent training session at the Yaba shop.',
    'Product demo for the marketing team.',
    'Recording the compliance refresher video.',
  ],
};

const REJECTION_REASONS = [
  'Slot already taken by a higher-priority booking — please pick another time.',
  'The car is out for servicing that day.',
  'Please book the smaller room for groups under six.',
  'Request came in too late for that day — needs 24 hours’ notice.',
];

const COMMENTS = [
  'Approved — please return the keys to the front desk afterwards.',
  'Can you confirm how many people will attend?',
  'Noted, thanks. Please leave the room as you found it.',
  'Fuel card is in the glovebox — log the mileage when you’re back.',
];

/** Departments that approve requests for a utility. */
const approversFor = (utilityId: string) => DEPARTMENTS.filter((d) => d.utilityIds.includes(utilityId));

function buildHistory(): UtilityRequest[] {
  const rand = mulberry32(4207);
  const now = Date.now();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const bookable = UTILITIES.filter((u) => approversFor(u.id).length > 0);
  const out: UtilityRequest[] = [];

  for (let i = 0; i < 64; i++) {
    const utility = pick(rand, bookable);
    const dept = approversFor(utility.id)[0];
    const requestorId = pick(rand, REQUESTORS.filter((u) => u !== dept.headId));
    const dayOffset = Math.floor(rand() * 90) - 75; // 75 days back … 14 days ahead
    const date = new Date(today.getTime() + dayOffset * DAY);
    if (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 2); // weekdays only
    const startMin = 8 * 60 + Math.floor(rand() * 16) * 30; // 08:00 … 15:30
    const durMin = pick(rand, [30, 60, 60, 90, 120]);
    const startTime = `${pad(Math.floor(startMin / 60))}:${pad(startMin % 60)}`;
    const endTime = `${pad(Math.floor((startMin + durMin) / 60))}:${pad((startMin + durMin) % 60)}`;
    const dateStr = format(date, 'yyyy-MM-dd');
    const endsAt = new Date(`${dateStr}T${endTime}`).getTime();
    // Upcoming bookings only go to options that aren't switched off.
    const openOptions = utility.options.filter((o) => o.isAvailable);
    const option = pick(rand, endsAt >= now && openOptions.length ? openOptions : utility.options);

    let created = new Date(`${dateStr}T${startTime}`).getTime() - (1 + rand() * 5) * DAY;
    if (created > now) created = now - (2 + rand() * 20) * 3600_000;

    const r = rand();
    let status: UtilityRequestStatus;
    if (endsAt < now) status = r < 0.6 ? 'completed' : r < 0.8 ? 'rejected' : 'cancelled';
    // Only bookings in the next few days are already approved — an approval holds the option
    // until the booking ends, so approving far ahead would block it for weeks.
    else if (endsAt - now < 3 * DAY) status = r < 0.5 ? 'pending' : r < 0.8 ? 'approved' : r < 0.9 ? 'rejected' : 'cancelled';
    else status = r < 0.7 ? 'pending' : r < 0.85 ? 'rejected' : 'cancelled';

    const id = `ur${101 + i}`;
    const log: UtilityRequestLogEntry[] = [
      { id: `url-${id}-1`, timestamp: new Date(created).toISOString(), actorId: requestorId, action: 'created', note: null },
    ];
    const reviewedAt = Math.min(now - 60_000, created + (1 + rand() * 20) * 3600_000);
    let rejectionReason: string | null = null;
    if (status === 'approved' || status === 'completed') {
      log.push({ id: `url-${id}-2`, timestamp: new Date(reviewedAt).toISOString(), actorId: dept.headId, action: 'approved', note: null });
    }
    if (status === 'completed') {
      log.push({ id: `url-${id}-3`, timestamp: new Date(endsAt + 20 * 60_000).toISOString(), actorId: dept.headId, action: 'completed', note: null });
    }
    if (status === 'rejected') {
      rejectionReason = pick(rand, REJECTION_REASONS);
      log.push({ id: `url-${id}-2`, timestamp: new Date(reviewedAt).toISOString(), actorId: dept.headId, action: 'rejected', note: rejectionReason });
    }
    if (status === 'cancelled') {
      log.push({ id: `url-${id}-2`, timestamp: new Date(reviewedAt).toISOString(), actorId: requestorId, action: 'cancelled', note: null });
    }

    const comments = rand() < 0.3 && status !== 'pending'
      ? [{
          id: `urc-${id}-1`,
          requestId: id,
          authorId: dept.headId,
          content: pick(rand, COMMENTS),
          createdAt: new Date(reviewedAt).toISOString(),
          updatedAt: null,
          isEdited: false,
          reactions: [],
          attachments: [],
        }]
      : [];

    out.push({
      id,
      utilityId: utility.id,
      utilityOptionId: option.id,
      departmentId: dept.id,
      requestorId,
      date: dateStr,
      startTime,
      endTime,
      details: pick(rand, DETAILS[utility.id] ?? ['Booking for a team activity.']),
      status,
      rejectionReason,
      createdAt: new Date(created).toISOString(),
      updatedAt: log[log.length - 1].timestamp,
      comments,
      log,
    });
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const UTILITY_REQUEST_HISTORY: UtilityRequest[] = buildHistory();
