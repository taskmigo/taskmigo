import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { PeopleWithAccessPageContent } from "./PeopleWithAccessPageContent.tsx";

export default function PeopleWithAccessPage() {
  return (
    <UIPageGuard id={pageResources.organizationPeople.id}>
      <>
        <PageTitle page="organizationPeople" />
        <PeopleWithAccessPageContent />
      </>
    </UIPageGuard>
  );
}
