import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AclLogDetail } from "#/features/authorization/log/AclLogDetail.tsx";
import { routes } from "#/routes.ts";

export default async function AclLogEntryPage({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;

  return (
    <UIPageGuard id={pageResources.aclLog.id}>
      <>
        <PageTitle parents={[{ page: "aclLog", href: routes.aclLogs }]} page="aclLogEntry" title={requestId} />
        <AclLogDetail key={requestId} id={requestId} />
      </>
    </UIPageGuard>
  );
}
