import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { TicketTypePageContent } from "./TicketTypePageContent";

export default async function TicketTypeDetailPage({ params }: { params: Promise<{ ticketTypeId: string }> }) {
  const { ticketTypeId } = await params;

  return (
    <UIPageGuard id={pageResources.ticketTypes.id}>
      <TicketTypePageContent id={ticketTypeId} />
    </UIPageGuard>
  );
}
