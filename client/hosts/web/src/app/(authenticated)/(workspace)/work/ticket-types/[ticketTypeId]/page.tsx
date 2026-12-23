import { TicketTypePageContent } from "./TicketTypePageContent";

export default async function TicketTypeDetailPage({ params }: { params: Promise<{ ticketTypeId: string }> }) {
  const { ticketTypeId } = await params;

  return <TicketTypePageContent id={ticketTypeId} />;
}
