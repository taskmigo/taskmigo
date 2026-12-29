import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { EditGroupPageContent } from "./EditGroupPageContent";

export default async function EditGroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;

  return (
    <UIPageGuard id={pageResources.groups.id}>
      <UIPageGuard id={pageActions.editGroup.id}>
        <EditGroupPageContent id={groupId} />
      </UIPageGuard>
    </UIPageGuard>
  );
}
