import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessRuleList } from "#/features/authorization/AccessRuleList.tsx";

export default function AccessRulesPage() {
  return (
    <UIPageGuard id={pageResources.accessRules.id}>
      <>
        <PageTitle page="accessRules" />
        <AccessRuleList />
      </>
    </UIPageGuard>
  );
}
