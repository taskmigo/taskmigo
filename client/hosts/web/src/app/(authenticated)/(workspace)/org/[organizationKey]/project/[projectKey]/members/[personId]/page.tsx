import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { ProjectMemberPageContent } from "./ProjectMemberPageContent.tsx";

export default async function ProjectMemberRoute({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params;

  return (
    <UIPageGuard id={pageResources.projectMembers.id}>
      <ProjectMemberPageContent id={personId} />
    </UIPageGuard>
  );
}
