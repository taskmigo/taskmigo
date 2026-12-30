import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { PeopleList } from "#/features/identity/PeopleList.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function PeoplePage() {
  const session = await requirePageSession();

  return (
    <UIPageGuard id={pageResources.people.id}>
      <>
        <PageTitle page="people" />
        <PeopleList key={session.user.id} userId={session.user.id} />
      </>
    </UIPageGuard>
  );
}
