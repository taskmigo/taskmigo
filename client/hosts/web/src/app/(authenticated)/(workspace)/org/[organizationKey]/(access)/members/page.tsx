import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { OrganizationPeoplePageContent } from "./OrganizationPeoplePageContent.tsx";

export default function OrganizationPeoplePage() {
  return (
    <UIPageGuard id={pageResources.organizationPeople.id}>
      <>
        <PageTitle page="organizationPeople" />
        <OrganizationPeoplePageContent />
      </>
    </UIPageGuard>
  );
}
