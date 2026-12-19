import { TicketPageContent } from "./TicketPageContent";

export default async function TicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;

  return <TicketPageContent id={ticketId} />;
}
