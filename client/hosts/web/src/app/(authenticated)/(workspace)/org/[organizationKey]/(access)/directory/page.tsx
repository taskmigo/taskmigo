import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { OrganizationDirectory } from "#/features/organization/directory/OrganizationDirectory.tsx";
import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";

export default function OrganizationDirectoryPage() {
  return (
    <UIPageGuard id={pageResources.organizationDirectory.id}>
      <>
        <PageTitle page="organizationDirectory" />
        <OrganizationDirectory />
      </>
    </UIPageGuard>
  );
}
