import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AclLogList } from "#/features/authorization/log/AclLogList.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function AclLogPage() {
  const session = await requirePageSession();

  return (
    <>
      <PageTitle page="aclLog" />
      <AclLogList key={session.user.id} userId={session.user.id} />
    </>
  );
}
