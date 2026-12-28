import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessRule } from "#/features/authorization/CreateAccessRule.tsx";
import { routes } from "#/routes.ts";

export default function NewOrganizationRulePage() {
  return (
    <>
      <PageTitle parents={[{ page: "organizationRules", href: routes.organizationRules }]} page="addRule" />
      <CreateAccessRule />
    </>
  );
}
