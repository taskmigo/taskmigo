import { TicketTypeManagementDetails } from "#/features/ticketing/ticket-types/TicketTypesManagement.tsx";

export default async function TicketTypeDetailPage({ params }: { params: Promise<{ ticketTypeId: string }> }) {
  const { ticketTypeId } = await params;

  return <TicketTypeManagementDetails id={ticketTypeId} />;
}
