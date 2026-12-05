import { useEffect, useMemo } from 'react';
import type { ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileBarChart2, Inbox, Link2, Ticket, Wrench } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Tabs } from '@/components/ui/index';
import { useAuthStore } from '@/store/authStore';
import { useProfile, useProfileStats } from '@/queries/profile';
import type { ProfileStats } from '@/api/profile';
import { ProfileHeader } from './ProfileHeader';
import type { ProfileStat } from './ProfileHeader';
import { PersonalInfoSection } from './PersonalInfoSection';
import { SecuritySection } from './SecuritySection';
import { NotificationsSection } from './NotificationsSection';

const NO_STATS: ProfileStats = {};

export function ProfilePage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const updateCurrentUser = useAuthStore((s) => s.updateCurrentUser);
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: profile } = useProfile();
  const statsQuery = useProfileStats();
  // On error the tiles show 0 rather than a spinner forever.
  const counts = statsQuery.data ?? (statsQuery.isError ? NO_STATS : null);

  // GET /profile carries fields /auth/me doesn't (phone number); keep the signed-in user in step.
  // If it fails, the page falls back to the signed-in user's details.
  useEffect(() => {
    if (!profile) return;
    updateCurrentUser({
      name: profile.name,
      avatarInitials: profile.avatarInitials,
      avatarColor: profile.avatarColor,
      departmentName: profile.departmentName,
      phoneNumber: profile.phoneNumber ?? null,
      notificationPrefs: profile.notificationPrefs,
    });
  }, [profile, updateCurrentUser]);

  const user = currentUser;
  const isAnalyst = user?.role === 'analyst';
  const tabs = [
    { id: 'personal', label: 'Personal info' },
    { id: 'security', label: 'Security' },
    ...(isAnalyst ? [] : [{ id: 'notifications', label: 'Notifications' }]),
  ];
  const requested = searchParams.get('tab');
  const activeTab = tabs.some((t) => t.id === requested) ? requested! : 'personal';

  const stats = useMemo((): ProfileStat[] => {
    const v = (n: number | undefined) => (counts ? (n ?? 0) : '…');
    if (isAnalyst) {
      return [
        { label: 'Saved reports', value: v(counts?.savedReports), icon: <FileBarChart2 size={17} /> },
        { label: 'Active share links', value: v(counts?.activeShareLinks), icon: <Link2 size={17} /> },
      ];
    }
    return [
      { label: 'Tickets raised', value: v(counts?.ticketsRaised), icon: <Ticket size={17} /> },
      { label: 'Assigned to me', value: v(counts?.assignedOpen), icon: <Inbox size={17} /> },
      { label: 'Resolved by me', value: v(counts?.resolvedByMe), icon: <CheckCircle2 size={17} /> },
      { label: 'Utility requests', value: v(counts?.utilityRequests), icon: <Wrench size={17} /> },
    ];
  }, [counts, isAnalyst]);

  if (!user) return <></>;
  const departmentName = user.departmentName ?? null;

  return (
    <PageWrapper title="My Profile" subtitle="Your details, security and how we reach you">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <ProfileHeader user={user} departmentName={departmentName} stats={stats} />

        <div>
          <Tabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(id) => setSearchParams(id === 'personal' ? {} : { tab: id }, { replace: true })}
          />
          <div className="pt-2">
            {/* Keyed on the loaded profile so the form picks up the phone number once it arrives. */}
            {activeTab === 'personal' && <PersonalInfoSection key={`${user.id}-${profile ? 'loaded' : 'initial'}`} user={user} departmentName={departmentName} />}
            {activeTab === 'security' && <SecuritySection />}
            {activeTab === 'notifications' && <NotificationsSection key={user.id} user={user} />}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
