import { TicketFieldPageContent } from "./TicketFieldPageContent";

export default async function TicketFieldPage({ params }: { params: Promise<{ fieldId: string }> }) {
  const { fieldId } = await params;

  return <TicketFieldPageContent id={fieldId} />;
}
