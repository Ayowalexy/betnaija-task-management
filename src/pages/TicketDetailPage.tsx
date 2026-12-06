import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTicketStore } from '../store/ticketStore';
import { useAuthStore } from '../store/authStore';
import { canSeeTicket } from '../services/tickets';
import { TicketDetail } from '../features/tickets/components/TicketDetail';
import { EmptyState } from '../components/shared/EmptyState';
import { Button } from '../components/ui/index';

export function TicketDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const ticket = useTicketStore((s) => s.tickets.find((t) => t.id === id));

  // Same read rule as GET /tickets/:id: a ticket outside the user's visibility is "not found".
  if (!ticket || !canSeeTicket(ticket, currentUser)) {
    return (
      <div className="flex flex-col items-center gap-4 p-16">
        <EmptyState title="Ticket not found" description="This ticket doesn't exist or has been deleted." />
        <Button variant="ghost" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/tickets')}>
          Back to Tickets
        </Button>
      </div>
    );
  }

  return <TicketDetail key={ticket.id} ticket={ticket} />;
}
