import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessResourceList } from "#/features/identity/access-resource/AccessResourceList.tsx";

export default function OrganizationRolesPage() {
  return (
    <UIPageGuard id={pageResources.organizationRoles.id}>
      <>
        <PageTitle page="organizationRoles" />
        <AccessResourceList kind="roles" />
      </>
    </UIPageGuard>
  );
}
