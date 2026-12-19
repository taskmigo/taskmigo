import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { Tickets } from "#/features/ticketing/tickets/Tickets.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function TicketsPage() {
  const session = await requirePageSession();

  return (
    <>
      <PageTitle>Tickets</PageTitle>
      <Tickets key={session.user.id} userId={session.user.id} />
    </>
  );
}
