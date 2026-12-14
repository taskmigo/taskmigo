import type { ReactNode } from "react";

import { WorkspaceShell } from "#/app/_layouts/workspace/WorkspaceShell.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const session = await requirePageSession();

  return <WorkspaceShell name={session.user.name ?? session.user.id}>{children}</WorkspaceShell>;
}
