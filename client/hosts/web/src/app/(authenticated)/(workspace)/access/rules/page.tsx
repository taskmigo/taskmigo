import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessRuleList } from "#/features/authorization/AccessRuleList.tsx";

export default function AccessRulesPage() {
  return (
    <>
      <PageTitle>Access rules</PageTitle>
      <AccessRuleList />
    </>
  );
}
