import { TicketDetail } from "#/features/workspace/ticket-detail.tsx";

export default async function TicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;

  return <TicketDetail id={ticketId} />;
}
