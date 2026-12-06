import type { Utility, UtilityOption } from '../types/index.js';

const opt = (id: string, name: string): UtilityOption => ({
  id,
  name,
  isAvailable: true,
  unavailableUntil: null,
  unavailableReason: null,
});

/** 5pm, `days` from today — keeps the "unavailable until" demo option in the future. */
function daysFromNowAt5pm(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(17, 0, 0, 0);
  return d.toISOString();
}

export const UTILITIES: Utility[] = [
  {
    id: 'util-meeting-rooms',
    name: 'Meeting Rooms',
    description: 'Bookable meeting and conference rooms across the office.',
    options: [
      opt('opt-mr-1', 'Meeting Room 1'),
      {
        ...opt('opt-mr-2', 'Meeting Room 2'),
        isAvailable: false,
        unavailableUntil: null,
        unavailableReason: 'Renovation — new video wall being installed',
      },
      opt('opt-mr-3', 'Boardroom'),
    ],
    calendar: {
      enabled: true,
      provider: 'google',
      calendarAddress: 'meetingrooms@bet9ja.com',
      syncMode: 'meeting',
    },
    status: 'active',
    createdAt: '2026-05-10T09:00:00.000Z',
    updatedAt: '2026-05-10T09:00:00.000Z',
  },
  {
    id: 'util-pool-cars',
    name: 'Pool Cars',
    description: 'Company vehicles available for official trips and errands.',
    options: [
      opt('opt-pc-1', 'Toyota Hiace (LND-234-KJ)'),
      opt('opt-pc-2', 'Toyota Camry (LND-778-XZ)'),
    ],
    calendar: {
      enabled: true,
      provider: 'outlook',
      calendarAddress: 'poolcars@bet9ja.com',
      syncMode: 'event',
    },
    status: 'active',
    createdAt: '2026-05-12T09:00:00.000Z',
    updatedAt: '2026-05-12T09:00:00.000Z',
  },
  {
    id: 'util-av-equipment',
    name: 'AV Equipment',
    description: 'Projectors, speakers, and video conferencing kits for events and training.',
    options: [
      opt('opt-av-1', 'Projector A'),
      {
        ...opt('opt-av-2', 'Portable PA System'),
        isAvailable: false,
        unavailableUntil: daysFromNowAt5pm(3),
        unavailableReason: 'Sent for repair — faulty amplifier',
      },
    ],
    calendar: {
      enabled: false,
      provider: null,
      calendarAddress: '',
      syncMode: null,
    },
    status: 'active',
    createdAt: '2026-06-01T09:00:00.000Z',
    updatedAt: '2026-06-01T09:00:00.000Z',
  },
];

export const getUtilityById = (id: string): Utility | undefined =>
  UTILITIES.find((u) => u.id === id);
