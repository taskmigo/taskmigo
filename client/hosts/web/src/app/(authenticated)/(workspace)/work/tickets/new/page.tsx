import { routes } from "#/routes.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateTicket } from "#/features/ticketing/tickets/CreateTicket.tsx";

export default function NewTicketPage() {
  return (
    <>
      <PageTitle parents={[{ page: "tickets", href: routes.tickets }]} page="createTicket" />
      <CreateTicket />
    </>
  );
}
