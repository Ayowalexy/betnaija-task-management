import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useUtilityRequest } from '../queries/utilityRequests';
import { UtilityRequestDetail } from '../features/utility-requests/components/UtilityRequestDetail';
import { EmptyState } from '../components/shared/EmptyState';
import { Button } from '../components/ui/index';

export function UtilityRequestDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: request, isPending, isError, error, isFetching, refetch } = useUtilityRequest(id);

  if (isPending) {
    return <div className="p-8 text-sm text-text-secondary">Loading request…</div>;
  }

  if (isError || !request) {
    return (
      <div className="flex flex-col items-center gap-4 p-16">
        <EmptyState
          title="Request not found"
          description={error?.message || "This utility request doesn't exist or has been deleted."}
        />
        <div className="flex gap-2">
          <Button variant="ghost" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/utility-requests')}>
            Back to Utility Requests
          </Button>
          {isError && (
            <Button variant="secondary" onClick={() => void refetch()} loading={isFetching}>
              Retry
            </Button>
          )}
        </div>
      </div>
    );
  }

  return <UtilityRequestDetail request={request} />;
}
