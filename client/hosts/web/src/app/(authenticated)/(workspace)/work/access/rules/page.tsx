import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessRuleList } from "#/features/authorization/AccessRuleList.tsx";

export default function OrganizationRulesPage() {
  return (
    <UIPageGuard id={pageResources.organizationRules.id}>
      <>
        <PageTitle page="organizationRules" />
        <AccessRuleList />
      </>
    </UIPageGuard>
  );
}
