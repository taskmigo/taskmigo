import { getTranslations } from "next-intl/server";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { StatementPlayground } from "#/features/authorization/playground/StatementPlayground.tsx";
import { routes } from "#/routes.ts";

export default async function StatementPlaygroundPage() {
  const pages = await getTranslations("pages");
  const playground = await getTranslations("statementPlayground");

  return (
    <>
      <PageTitle parents={[{ title: pages("accessRules"), path: routes.accessRules }]} title={playground("title")} />
      <StatementPlayground />
    </>
  );
}
