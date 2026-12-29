import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { StatementPlayground } from "#/features/authorization/playground/StatementPlayground.tsx";
import { routes } from "#/routes.ts";

export default function StatementPlaygroundPage() {
  return (
    <UIPageGuard id={pageResources.statementPlayground.id}>
      <>
        <PageTitle parents={[{ page: "accessRules", href: routes.accessRules }]} page="statementPlayground" />
        <StatementPlayground />
      </>
    </UIPageGuard>
  );
}
