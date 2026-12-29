import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { EditOrganizationRolePageContent } from "./EditOrganizationRolePageContent.tsx";

export default async function EditOrganizationRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;

  return (
    <UIPageGuard id={pageResources.organizationRoles.id}>
      <UIPageGuard id={pageActions.editOrganizationRole.id}>
        <EditOrganizationRolePageContent id={roleId} />
      </UIPageGuard>
    </UIPageGuard>
  );
}
