import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { WorkspaceSettings } from "#/app/(authenticated)/(workspace)/settings/WorkspaceSettings.tsx";

export default function InstanceSettingsPage() {
  return (
    <>
      <PageTitle page="instanceSettings" />
      <WorkspaceSettings />
    </>
  );
}
