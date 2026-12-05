import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Wrench, ListChecks, CalendarCheck2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper.js';
import { Button } from '@/components/ui/index.js';
import { EmptyState } from '@/components/shared/EmptyState.js';
import { useModal } from '@/hooks/useModal.js';
import { cn } from '@/lib/cn';
import { useUtilities } from '@/queries/utilities';
import { UtilityCard } from './UtilityCard.js';
import { CreateUtilityModal } from './CreateUtilityModal.js';

export function UtilitiesPage(): ReactElement {
  const navigate = useNavigate();
  const { isOpen, open, close } = useModal();

  const utilitiesQuery = useUtilities();
  const utilities = utilitiesQuery.data?.data ?? [];
  const loading = utilitiesQuery.isPending;
  const error = utilitiesQuery.isError && !utilitiesQuery.data ? utilitiesQuery.error.message : null;

  function handleCardClick(id: string): void {
    void navigate(`/utilities/${id}`);
  }

  const totalUtilities = utilitiesQuery.data?.total ?? utilities.length;
  const totalOptions = utilities.reduce((sum, u) => sum + u.options.length, 0);
  const totalSynced = utilities.filter((u) => u.calendar.enabled).length;

  const actions = (
    <Button leftIcon={<Plus size={16} />} onClick={open}>
      Create Utility
    </Button>
  );

  return (
    <PageWrapper
      title="Utility"
      subtitle="Manage bookable organization resources like meeting rooms and pool cars"
      actions={actions}
    >
      <div className="flex flex-col gap-6">
        {/* Summary stat cards */}
        <div className="grid grid-cols-3 gap-4 [@media(max-width:640px)]:grid-cols-[1fr]">
          <div className="flex items-center gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className="w-11 h-11 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <Wrench size={20} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-2xl font-bold text-text-primary leading-none">{totalUtilities}</span>
              <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider">Total Utilities</span>
            </div>
          </div>

          <div className="flex items-center gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className="w-11 h-11 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <ListChecks size={20} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-2xl font-bold text-text-primary leading-none">{totalOptions}</span>
              <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider">Total Options</span>
            </div>
          </div>

          <div className="flex items-center gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className="w-11 h-11 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <CalendarCheck2 size={20} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-2xl font-bold text-text-primary leading-none">{totalSynced}</span>
              <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider">Calendar-Synced</span>
            </div>
          </div>
        </div>

        {/* Utility card grid */}
        {loading ? (
          <EmptyState icon={<Wrench size={40} />} title="Loading utilities…" description="Please wait while we fetch your utilities." />
        ) : error ? (
          <EmptyState
            icon={<Wrench size={40} />}
            title="Failed to load utilities"
            description={error}
            action={<Button onClick={() => void utilitiesQuery.refetch()}>Retry</Button>}
          />
        ) : utilities.length === 0 ? (
          <EmptyState
            icon={<Wrench size={40} />}
            title="No utilities yet"
            description="Create your first utility, like Meeting Rooms or Pool Cars, so people can request to use it."
            action={
              <Button leftIcon={<Plus size={16} />} onClick={open}>
                Create Utility
              </Button>
            }
          />
        ) : (
          <div
            className={cn(
              'grid grid-cols-[repeat(auto-fill,_minmax(280px,_1fr))] gap-5 [@media(max-width:640px)]:grid-cols-[1fr] transition-opacity',
              utilitiesQuery.isFetching && !loading && 'opacity-60',
            )}
          >
            {utilities.map((utility) => (
              <UtilityCard key={utility.id} utility={utility} onClick={handleCardClick} />
            ))}
          </div>
        )}
      </div>

      <CreateUtilityModal isOpen={isOpen} onClose={close} />
    </PageWrapper>
  );
}
