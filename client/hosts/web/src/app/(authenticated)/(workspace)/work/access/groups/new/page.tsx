import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { routes } from "#/routes.ts";

export default function NewOrganizationGroupPage() {
  return (
    <UIPageGuard id={pageResources.organizationGroups.id}>
      <UIPageGuard id={pageActions.addOrganizationGroup.id}>
        <>
          <PageTitle parents={[{ page: "organizationGroups", href: routes.organizationGroups }]} page="addGroup" />
          <CreateAccessResource kind="groups" />
        </>
      </UIPageGuard>
    </UIPageGuard>
  );
}
