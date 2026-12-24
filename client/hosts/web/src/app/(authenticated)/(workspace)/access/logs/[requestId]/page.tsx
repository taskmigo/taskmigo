import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AclLogDetail } from "#/features/authorization/log/AclLogDetail.tsx";
import { routes } from "#/routes.ts";

export default async function AclLogEntryPage({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;

  return (
    <>
      <PageTitle parents={[{ page: "aclLog", href: routes.aclLogs }]} page="aclLogEntry" title={requestId} />
      <AclLogDetail key={requestId} id={requestId} />
    </>
  );
}
