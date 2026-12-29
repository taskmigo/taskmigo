import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessResourceList } from "#/features/identity/access-resource/AccessResourceList.tsx";

export default function RolesPage() {
  return (
    <UIPageGuard id={pageResources.roles.id}>
      <>
        <PageTitle page="roles" />
        <AccessResourceList kind="roles" />
      </>
    </UIPageGuard>
  );
}
