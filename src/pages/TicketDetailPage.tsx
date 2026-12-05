import { useState, useEffect, useCallback, useRef } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { Ticket } from '../types/index';
import { ticketsApi } from '../api/tickets';
import { TicketDetail } from '../features/tickets/components/TicketDetail';
import { EmptyState } from '../components/shared/EmptyState';
import { Button } from '../components/ui/index';

export function TicketDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadedIdRef = useRef<string | null>(null);

  const fetchTicket = useCallback(() => {
    if (!id) return;
    // Only show the full-page loader on the first load of this ticket — later refreshes
    // (status changes, comments, …) update in place without unmounting the page.
    if (loadedIdRef.current !== id) setLoading(true);
    ticketsApi.get(id)
      .then((t) => {
        loadedIdRef.current = id;
        setTicket(t);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        setTicket(null);
        setError(err instanceof Error && err.message ? err.message : 'Failed to load ticket.');
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    fetchTicket();
  }, [fetchTicket]);

  if (loading) {
    return <div className="p-8 text-sm text-text-secondary">Loading ticket…</div>;
  }

  if (error || !ticket) {
    return (
      <div className="flex flex-col items-center gap-4 p-16">
        <EmptyState title="Ticket not found" description={error ?? "This ticket doesn't exist or has been deleted."} />
        <Button variant="ghost" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/tickets')}>
          Back to Tickets
        </Button>
      </div>
    );
  }

  return <TicketDetail ticket={ticket} onRefresh={fetchTicket} />;
}
