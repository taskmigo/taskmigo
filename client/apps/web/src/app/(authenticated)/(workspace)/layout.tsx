import type { ReactNode } from "react";

import { WorkspaceShell } from "@/features/workspace/workspace-shell";
import { requirePageSession } from "@/page-session";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const session = await requirePageSession();
  return <WorkspaceShell name={session.user.name ?? session.user.id}>{children}</WorkspaceShell>;
}
