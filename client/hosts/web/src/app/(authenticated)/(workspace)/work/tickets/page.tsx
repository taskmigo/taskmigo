import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { Tickets } from "#/features/ticketing/tickets/Tickets.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function TicketsPage() {
  const session = await requirePageSession();

  return (
    <UIPageGuard id={pageResources.tickets.id}>
      <>
        <PageTitle page="tickets" />
        <Tickets key={session.user.id} userId={session.user.id} />
      </>
    </UIPageGuard>
  );
}
