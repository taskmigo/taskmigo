import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { TicketPageContent } from "./TicketPageContent";

export default async function TicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;

  return (
    <UIPageGuard id={pageResources.tickets.id}>
      <TicketPageContent id={ticketId} />
    </UIPageGuard>
  );
}
