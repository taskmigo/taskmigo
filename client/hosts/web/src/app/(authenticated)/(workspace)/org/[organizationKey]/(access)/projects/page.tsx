import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { ProjectsPageContent } from "./ProjectsPageContent.tsx";

export default async function ProjectsPage() {
  const { user } = await requirePageSession();

  return (
    <UIPageGuard id={pageResources.organizationProjects.id}>
      <>
        <PageTitle page="organizationProjects" />
        <ProjectsPageContent viewer={{ id: user.userId, username: user.id, name: user.name ?? user.id }} />
      </>
    </UIPageGuard>
  );
}
