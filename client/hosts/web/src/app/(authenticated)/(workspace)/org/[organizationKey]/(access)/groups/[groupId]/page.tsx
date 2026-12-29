import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { OrganizationGroupPageContent } from "./OrganizationGroupPageContent.tsx";

export default async function OrganizationGroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;

  return (
    <UIPageGuard id={pageResources.organizationGroups.id}>
      <OrganizationGroupPageContent id={groupId} />
    </UIPageGuard>
  );
}
