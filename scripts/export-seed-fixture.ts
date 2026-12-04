/**
 * Exports the mock data that powers the mock-only build (main) as a JSON fixture, so the
 * backend can seed a local database with exactly the same people, departments, tickets and
 * history the UI was designed against.
 *
 *   npx jiti scripts/export-seed-fixture.ts > ../task-management-be/src/database/seeders/fixtures/mock-data.json
 *
 * Synthetic insights history is generated relative to "today", so re-export when you reseed.
 */
import { USERS } from '../src/mocks/users';
import { DEPARTMENTS } from '../src/mocks/departments';
import { TICKETS } from '../src/mocks/tickets';
import { ROSTER } from '../src/mocks/roster';
import { NOTIFICATIONS } from '../src/mocks/notifications';
import { PAYMENTS } from '../src/mocks/payments';
import { UTILITIES } from '../src/mocks/utilities';
import { UTILITY_REQUESTS } from '../src/mocks/utilityRequests';
import { TEST_ACCOUNTS } from '../src/mocks/testAccounts';
import { getInsightsDataset } from '../src/mocks/insightsDataset';

const fixture = {
  generatedAt: new Date().toISOString(),
  users: USERS,
  departments: DEPARTMENTS,
  tickets: TICKETS,
  roster: ROSTER,
  notifications: NOTIFICATIONS,
  payments: PAYMENTS,
  utilities: UTILITIES,
  utilityRequests: UTILITY_REQUESTS,
  testAccounts: TEST_ACCOUNTS,
  history: getInsightsDataset(),
};

process.stdout.write(JSON.stringify(fixture, null, 1));
