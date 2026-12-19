import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { UserAuditLog } from "#/features/audit/UserAuditLog.tsx";

export default function UserAuditLogsPage() {
  return (
    <>
      <PageTitle>Audit history</PageTitle>
      <UserAuditLog />
    </>
  );
}
