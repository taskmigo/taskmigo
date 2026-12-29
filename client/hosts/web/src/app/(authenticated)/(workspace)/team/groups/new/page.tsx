import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { routes } from "#/routes.ts";

export default function NewGroupPage() {
  return (
    <UIPageGuard id={pageResources.groups.id}>
      <UIPageGuard id={pageActions.addGroup.id}>
        <>
          <PageTitle parents={[{ page: "groups", href: routes.groups }]} page="addGroup" />
          <CreateAccessResource kind="groups" />
        </>
      </UIPageGuard>
    </UIPageGuard>
  );
}
