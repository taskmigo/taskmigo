import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketTypesManagement } from "#/features/ticketing/ticket-types/TicketTypesManagement.tsx";

export default function TicketTypesPage() {
  return (
    <>
      <PageTitle>Ticket types</PageTitle>
      <TicketTypesManagement />
    </>
  );
}
