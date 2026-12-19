import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { PeopleList } from "#/features/identity/PeopleList.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function PeoplePage() {
  const session = await requirePageSession();

  return (
    <>
      <PageTitle>People</PageTitle>
      <PeopleList key={session.user.id} userId={session.user.id} />
    </>
  );
}
