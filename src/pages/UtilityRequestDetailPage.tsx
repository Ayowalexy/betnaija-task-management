import { useState, useEffect, useCallback } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { UtilityRequest } from '../types/index';
import { utilityRequestsApi } from '../api/utility-requests';
import { UtilityRequestDetail } from '../features/utility-requests/components/UtilityRequestDetail';
import { EmptyState } from '../components/shared/EmptyState';
import { Button } from '../components/ui/index';

export function UtilityRequestDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [request, setRequest] = useState<UtilityRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // `quiet` refreshes after an action without blanking the page.
  const fetchRequest = useCallback((quiet = false) => {
    if (!id) return;
    if (!quiet) setLoading(true);
    setError(null);
    utilityRequestsApi.get(id)
      .then((r) => { setRequest(r); setLoading(false); })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load utility request.');
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    fetchRequest();
  }, [fetchRequest]);

  if (loading) {
    return <div className="p-8 text-sm text-text-secondary">Loading request…</div>;
  }

  if (error || !request) {
    return (
      <div className="flex flex-col items-center gap-4 p-16">
        <EmptyState title="Request not found" description={error ?? "This utility request doesn't exist or has been deleted."} />
        <Button variant="ghost" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/utility-requests')}>
          Back to Utility Requests
        </Button>
      </div>
    );
  }

  return <UtilityRequestDetail request={request} onRefresh={() => fetchRequest(true)} />;
}
