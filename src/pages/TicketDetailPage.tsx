import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTicket } from '../queries/tickets';
import { TicketDetail } from '../features/tickets/components/TicketDetail';
import { EmptyState } from '../components/shared/EmptyState';
import { Button } from '../components/ui/index';

export function TicketDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: ticket, isPending, error, isFetching, refetch } = useTicket(id);

  if (isPending) {
    return <div className="p-8 text-sm text-text-secondary">Loading ticket…</div>;
  }

  // A failed background refresh (e.g. right after transferring the ticket away) keeps the
  // ticket on screen; only show the error when there is nothing to show.
  if (!ticket) {
    return (
      <div className="flex flex-col items-center gap-4 p-16">
        <EmptyState
          title="Ticket not found"
          description={error?.message || "This ticket doesn't exist or has been deleted."}
        />
        <div className="flex gap-2">
          <Button variant="ghost" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/tickets')}>
            Back to Tickets
          </Button>
          <Button variant="secondary" onClick={() => void refetch()} loading={isFetching}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return <TicketDetail key={ticket.id} ticket={ticket} />;
}
