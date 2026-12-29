import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { RolePageContent } from "./RolePageContent";

export default async function RolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;

  return (
    <UIPageGuard id={pageResources.roles.id}>
      <RolePageContent id={roleId} />
    </UIPageGuard>
  );
}
