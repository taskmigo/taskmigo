import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessRuleList } from "#/features/authorization/AccessRuleList.tsx";

export default function OrganizationRulesPage() {
  return (
    <>
      <PageTitle page="organizationRules" />
      <AccessRuleList />
    </>
  );
}
