import { routes } from "#/routes.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketFieldDetails } from "#/features/ticketing/ticket-fields/TicketFieldDetails.tsx";

export default async function TicketFieldPage({ params }: { params: Promise<{ fieldId: string }> }) {
  const { fieldId } = await params;

  return (
    <>
      <PageTitle parents={[{ title: "Ticket fields", href: routes.ticketFields }]}>Ticket field</PageTitle>
      <TicketFieldDetails id={fieldId} />
    </>
  );
}
