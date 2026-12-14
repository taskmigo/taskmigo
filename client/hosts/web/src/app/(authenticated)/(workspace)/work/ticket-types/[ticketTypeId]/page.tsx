import { TicketTemplateHistory } from "#/features/ticketing/ticket-types/TicketTemplateHistory.tsx";
import { TicketTypeManagementDetails } from "#/features/ticketing/ticket-types/TicketTypesManagement.tsx";

export default async function TemplateHistoryPage({ params }: { params: Promise<{ ticketTypeId: string }> }) {
  const { ticketTypeId } = await params;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Ticket type</h1>
      <TicketTypeManagementDetails id={ticketTypeId} />
      <TicketTemplateHistory ticketTypeId={ticketTypeId} />
    </div>
  );
}
