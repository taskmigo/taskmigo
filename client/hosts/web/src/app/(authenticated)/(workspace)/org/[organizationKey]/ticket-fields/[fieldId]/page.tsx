import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { TicketFieldPageContent } from "./TicketFieldPageContent";

export default async function TicketFieldPage({ params }: { params: Promise<{ fieldId: string }> }) {
  const { fieldId } = await params;

  return (
    <UIPageGuard id={pageResources.ticketFields.id}>
      <TicketFieldPageContent id={fieldId} />
    </UIPageGuard>
  );
}
