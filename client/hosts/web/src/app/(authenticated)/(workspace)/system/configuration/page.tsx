import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { ConfigurationView } from "#/features/configuration/ConfigurationView.tsx";

export default function ConfigurationPage() {
  return (
    <UIPageGuard id={pageResources.configuration.id}>
      <>
        <PageTitle page="configuration" />
        <ConfigurationView />
      </>
    </UIPageGuard>
  );
}
