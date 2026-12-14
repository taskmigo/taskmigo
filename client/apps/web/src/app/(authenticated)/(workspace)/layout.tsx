import type { ReactNode } from "react";

import { WorkspaceQueryProvider } from "#/features/workspace/query-provider.tsx";
import { WorkspaceShell } from "#/features/workspace/workspace-shell.tsx";
import { requirePageSession } from "#/page-session.ts";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const session = await requirePageSession();

  return (
    <WorkspaceQueryProvider key={session.user.id}>
      <WorkspaceShell name={session.user.name ?? session.user.id}>{children}</WorkspaceShell>
    </WorkspaceQueryProvider>
  );
}
