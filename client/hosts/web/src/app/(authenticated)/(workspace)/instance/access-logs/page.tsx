import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AclLogList } from "#/features/authorization/log/AclLogList.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function AclLogPage() {
  const session = await requirePageSession();

  return (
    <UIPageGuard id={pageResources.aclLog.id}>
      <>
        <PageTitle page="aclLog" />
        <AclLogList key={session.user.id} userId={session.user.id} />
      </>
    </UIPageGuard>
  );
}
