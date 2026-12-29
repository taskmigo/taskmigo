import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { OrganizationList } from "#/features/organization/OrganizationList.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function OrganizationsPage() {
  const { user } = await requirePageSession();

  return (
    <UIPageGuard id={pageResources.organizations.id}>
      <>
        <PageTitle page="organizations" />
        <OrganizationList viewer={{ id: user.userId, username: user.id, name: user.name ?? user.id }} />
      </>
    </UIPageGuard>
  );
}
