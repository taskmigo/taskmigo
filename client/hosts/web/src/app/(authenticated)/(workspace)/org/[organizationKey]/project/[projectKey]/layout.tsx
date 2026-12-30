import type { ReactNode } from "react";

import { ProjectScope } from "#/app/_layouts/workspace/OrganizationScope.tsx";

export default function ProjectLayout({ children }: { children: ReactNode }) {
  return <ProjectScope>{children}</ProjectScope>;
}
