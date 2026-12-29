import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { routes } from "#/routes.ts";

export default function NewOrganizationRolePage() {
  return (
    <UIPageGuard id={pageResources.organizationRoles.id}>
      <UIPageGuard id={pageActions.addOrganizationRole.id}>
        <>
          <PageTitle parents={[{ page: "organizationRoles", href: routes.organizationRoles }]} page="addRole" />
          <CreateAccessResource kind="roles" />
        </>
      </UIPageGuard>
    </UIPageGuard>
  );
}
