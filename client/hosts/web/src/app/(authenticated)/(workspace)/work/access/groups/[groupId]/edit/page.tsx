import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { EditOrganizationGroupPageContent } from "./EditOrganizationGroupPageContent.tsx";

export default async function EditOrganizationGroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;

  return (
    <UIPageGuard id={pageResources.organizationGroups.id}>
      <UIPageGuard id={pageActions.editOrganizationGroup.id}>
        <EditOrganizationGroupPageContent id={groupId} />
      </UIPageGuard>
    </UIPageGuard>
  );
}
