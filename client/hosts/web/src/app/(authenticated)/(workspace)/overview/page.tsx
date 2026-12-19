import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { WorkspaceOverview } from "./WorkspaceOverview";

export default function WorkspacePage() {
  return (
    <>
      <PageTitle>Overview</PageTitle>
      <WorkspaceOverview />
    </>
  );
}
