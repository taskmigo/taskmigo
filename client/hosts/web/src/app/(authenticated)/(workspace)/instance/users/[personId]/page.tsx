import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { PersonPageContent } from "./PersonPageContent";

export default async function PersonPage({ params }: { params: Promise<{ personId: string }> }) {
  const session = await requirePageSession();
  const { personId } = await params;

  return (
    <UIPageGuard id={pageResources.people.id}>
      <PersonPageContent id={personId} userId={session.user.id} />
    </UIPageGuard>
  );
}
