import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { WorkspaceSettings } from "./WorkspaceSettings";

export default function SettingsPage() {
  return (
    <>
      <PageTitle>Settings</PageTitle>
      <WorkspaceSettings />
    </>
  );
}
