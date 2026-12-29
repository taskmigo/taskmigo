import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketFieldsManagement } from "#/features/ticketing/ticket-fields/TicketFieldsManagement.tsx";

export default function TicketFieldsPage() {
  return (
    <UIPageGuard id={pageResources.ticketFields.id}>
      <>
        <PageTitle page="ticketFields" />
        <TicketFieldsManagement />
      </>
    </UIPageGuard>
  );
}
