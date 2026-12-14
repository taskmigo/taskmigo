import { TicketFieldDetails } from "#/features/ticketing/ticket-fields/TicketFieldDetails.tsx";

export default async function TicketFieldPage({ params }: { params: Promise<{ fieldId: string }> }) {
  const { fieldId } = await params;

  return <TicketFieldDetails id={fieldId} />;
}
