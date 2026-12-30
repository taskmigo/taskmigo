import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { ProjectMembersPageContent } from "./ProjectMembersPageContent.tsx";

export default function ProjectMembersPage() {
  return (
    <UIPageGuard id={pageResources.projectMembers.id}>
      <>
        <PageTitle page="projectMembers" />
        <ProjectMembersPageContent />
      </>
    </UIPageGuard>
  );
}
