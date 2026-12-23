import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { StatementPlayground } from "#/features/authorization/playground/StatementPlayground.tsx";
import { routes } from "#/routes.ts";

export default function StatementPlaygroundPage() {
  return (
    <>
      <PageTitle parents={[{ page: "accessRules", href: routes.accessRules }]} page="statementPlayground" />
      <StatementPlayground />
    </>
  );
}
