import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { routes } from "#/routes.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreatePerson } from "#/features/identity/CreatePerson.tsx";

export default function NewPersonPage() {
  return (
    <UIPageGuard id={pageResources.people.id}>
      <UIPageGuard id={pageActions.addPerson.id}>
        <>
          <PageTitle parents={[{ page: "people", href: routes.people }]} page="addPerson" />
          <CreatePerson />
        </>
      </UIPageGuard>
    </UIPageGuard>
  );
}
