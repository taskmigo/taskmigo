import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { OrganizationList } from "#/features/organization/OrganizationList.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function OrganizationsPage() {
  const { user } = await requirePageSession();

  return (
    <>
      <PageTitle page="organizations" />
      <OrganizationList viewer={{ id: user.userId, username: user.id, name: user.name ?? user.id }} />
    </>
  );
}
