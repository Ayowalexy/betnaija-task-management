import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileBarChart2, Inbox, Link2, Ticket, Wrench } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Tabs } from '@/components/ui/index';
import { useAuthStore } from '@/store/authStore';
import { useTicketStore } from '@/store/ticketStore';
import { useReportsStore } from '@/store/reportsStore';
import { useUtilityRequestStore } from '@/store/utilityRequestStore';
import { DEPARTMENTS } from '@/mocks/departments';
import { ProfileHeader } from './ProfileHeader';
import type { ProfileStat } from './ProfileHeader';
import { PersonalInfoSection } from './PersonalInfoSection';
import { SecuritySection } from './SecuritySection';
import { NotificationsSection } from './NotificationsSection';

const DONE = new Set(['resolved', 'closed']);

export function ProfilePage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const tickets = useTicketStore((s) => s.tickets);
  const reports = useReportsStore((s) => s.reports);
  const shares = useReportsStore((s) => s.shares);
  const utilityRequests = useUtilityRequestStore((s) => s.requests);
  const [searchParams, setSearchParams] = useSearchParams();

  const isAnalyst = currentUser?.role === 'analyst';
  const tabs = [
    { id: 'personal', label: 'Personal info' },
    { id: 'security', label: 'Security' },
    ...(isAnalyst ? [] : [{ id: 'notifications', label: 'Notifications' }]),
  ];
  const requested = searchParams.get('tab');
  const activeTab = tabs.some((t) => t.id === requested) ? requested! : 'personal';

  const stats = useMemo((): ProfileStat[] => {
    if (!currentUser) return [];
    if (isAnalyst) {
      const mine = reports.filter((r) => r.ownerId === currentUser.id);
      const activeLinks = shares.filter(
        (s) => mine.some((r) => r.id === s.reportId) && !s.revokedAt && (!s.expiresAt || new Date(s.expiresAt) > new Date()),
      );
      return [
        { label: 'Saved reports', value: mine.length, icon: <FileBarChart2 size={17} /> },
        { label: 'Active share links', value: activeLinks.length, icon: <Link2 size={17} /> },
      ];
    }
    const raised = tickets.filter((t) => t.requestorId === currentUser.id);
    const assigned = tickets.filter((t) => t.assigneeId === currentUser.id);
    return [
      { label: 'Tickets raised', value: raised.length, icon: <Ticket size={17} /> },
      { label: 'Assigned to me', value: assigned.filter((t) => !DONE.has(t.status)).length, icon: <Inbox size={17} /> },
      { label: 'Resolved by me', value: assigned.filter((t) => DONE.has(t.status)).length, icon: <CheckCircle2 size={17} /> },
      { label: 'Utility requests', value: utilityRequests.filter((r) => r.requestorId === currentUser.id).length, icon: <Wrench size={17} /> },
    ];
  }, [currentUser, isAnalyst, reports, shares, tickets, utilityRequests]);

  if (!currentUser) return <></>;
  const departmentName = DEPARTMENTS.find((d) => d.id === currentUser.departmentId)?.name ?? null;

  async function handleSave() {
    try {
      const updated = await profileApi.update({ notificationPrefs: prefs });
      useAuthStore.getState().setCurrentUser(updated);
      onUpdate(updated);
      toast({ type: 'success', message: 'Notification preferences saved.' });
    } catch {
      toast({ type: 'error', message: 'Failed to save notification preferences.' });
    }
  }

  return (
    <PageWrapper title="My Profile" subtitle="Your details, security and how we reach you">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <ProfileHeader user={currentUser} departmentName={departmentName} stats={stats} />

        <div>
          <Tabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(id) => setSearchParams(id === 'personal' ? {} : { tab: id }, { replace: true })}
          />
          <div className="pt-2">
            {activeTab === 'personal' && <PersonalInfoSection key={currentUser.id} user={currentUser} departmentName={departmentName} />}
            {activeTab === 'security' && <SecuritySection user={currentUser} />}
            {activeTab === 'notifications' && <NotificationsSection key={currentUser.id} user={currentUser} />}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
