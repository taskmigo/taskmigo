import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { OrganizationRolePageContent } from "./OrganizationRolePageContent.tsx";

export default async function OrganizationRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;

  return (
    <UIPageGuard id={pageResources.organizationRoles.id}>
      <OrganizationRolePageContent id={roleId} />
    </UIPageGuard>
  );
}
