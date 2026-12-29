import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { GroupPageContent } from "./GroupPageContent";

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;

  return (
    <UIPageGuard id={pageResources.groups.id}>
      <GroupPageContent id={groupId} />
    </UIPageGuard>
  );
}
