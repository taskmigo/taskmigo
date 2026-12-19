import { routes } from "#/routes.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateTicket } from "#/features/ticketing/tickets/CreateTicket.tsx";

export default function NewTicketPage() {
  return (
    <>
      <PageTitle parents={[{ title: "Tickets", href: routes.tickets }]}>Create ticket</PageTitle>
      <CreateTicket />
    </>
  );
}
