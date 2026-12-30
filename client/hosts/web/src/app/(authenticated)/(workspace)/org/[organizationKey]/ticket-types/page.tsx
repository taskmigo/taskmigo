import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketTypesManagement } from "#/features/ticketing/ticket-types/TicketTypesManagement.tsx";

export default function TicketTypesPage() {
  return (
    <UIPageGuard id={pageResources.ticketTypes.id}>
      <>
        <PageTitle page="ticketTypes" />
        <TicketTypesManagement />
      </>
    </UIPageGuard>
  );
}
