import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { routes } from "#/routes.ts";

export default function NewRolePage() {
  return (
    <UIPageGuard id={pageResources.roles.id}>
      <UIPageGuard id={pageActions.addRole.id}>
        <>
          <PageTitle parents={[{ page: "roles", href: routes.roles }]} page="addRole" />
          <CreateAccessResource kind="roles" />
        </>
      </UIPageGuard>
    </UIPageGuard>
  );
}
