import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketFieldsManagement } from "#/features/ticketing/ticket-fields/TicketFieldsManagement.tsx";

export default function TicketFieldsPage() {
  return (
    <>
      <PageTitle page="ticketFields" />
      <TicketFieldsManagement />
    </>
  );
}
