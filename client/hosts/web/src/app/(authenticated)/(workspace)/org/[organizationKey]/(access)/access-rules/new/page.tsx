import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessRule } from "#/features/authorization/CreateAccessRule.tsx";
import { routes } from "#/routes.ts";

export default function NewOrganizationRulePage() {
  return (
    <UIPageGuard id={pageResources.organizationRules.id}>
      <UIPageGuard id={pageActions.addOrganizationRule.id}>
        <>
          <PageTitle parents={[{ page: "organizationRules", href: routes.organizationRules }]} page="addRule" />
          <CreateAccessRule />
        </>
      </UIPageGuard>
    </UIPageGuard>
  );
}
