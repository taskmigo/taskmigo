import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { PersonAccessPageContent } from "./PersonAccessPageContent.tsx";

export default async function PersonAccessPage({ params }: { params: Promise<{ personId: string }> }) {
  const [{ personId }, { user }] = await Promise.all([params, requirePageSession()]);

  return (
    <UIPageGuard id={pageResources.organizationPeople.id}>
      <PersonAccessPageContent id={personId} userId={user.userId} />
    </UIPageGuard>
  );
}
