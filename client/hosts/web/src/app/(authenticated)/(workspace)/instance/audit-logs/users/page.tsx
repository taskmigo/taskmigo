import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { UserAuditLog } from "#/features/audit/UserAuditLog.tsx";

export default function UserAuditLogsPage() {
  return (
    <UIPageGuard id={pageResources.auditHistory.id}>
      <>
        <PageTitle page="auditHistory" />
        <UserAuditLog />
      </>
    </UIPageGuard>
  );
}
