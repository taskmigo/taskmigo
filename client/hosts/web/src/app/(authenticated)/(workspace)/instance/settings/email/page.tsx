import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { EmailView } from "#/features/configuration/email/EmailView.tsx";
import { routes } from "#/routes.ts";

export default function EmailPage() {
  return (
    <UIPageGuard id={pageResources.email.id}>
      <>
        <PageTitle parents={[{ page: "instanceSettings", href: routes.instanceSettings }]} page="email" />
        <EmailView />
      </>
    </UIPageGuard>
  );
}
