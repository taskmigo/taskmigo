import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { ConfigurationView } from "#/features/configuration/ConfigurationView.tsx";

export default function ConfigurationPage() {
  return (
    <>
      <PageTitle>Configuration</PageTitle>
      <ConfigurationView />
    </>
  );
}
