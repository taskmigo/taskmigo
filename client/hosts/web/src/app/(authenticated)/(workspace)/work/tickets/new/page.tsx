import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { routes } from "#/routes.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateTicket } from "#/features/ticketing/tickets/CreateTicket.tsx";

export default function NewTicketPage() {
  return (
    <UIPageGuard id={pageResources.tickets.id}>
      <UIPageGuard id={pageActions.createTicket.id}>
        <>
          <PageTitle parents={[{ page: "tickets", href: routes.tickets }]} page="createTicket" />
          <CreateTicket />
        </>
      </UIPageGuard>
    </UIPageGuard>
  );
}
