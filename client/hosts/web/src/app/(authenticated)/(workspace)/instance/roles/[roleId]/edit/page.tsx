import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { EditRolePageContent } from "./EditRolePageContent";

export default async function EditRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;

  return (
    <UIPageGuard id={pageResources.roles.id}>
      <UIPageGuard id={pageActions.editRole.id}>
        <EditRolePageContent id={roleId} />
      </UIPageGuard>
    </UIPageGuard>
  );
}
