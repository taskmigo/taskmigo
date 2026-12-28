import type { ReactNode } from "react";

import { OrganizationScope } from "#/app/_layouts/workspace/OrganizationScope.tsx";

export default function WorkLayout({ children }: { children: ReactNode }) {
  return <OrganizationScope>{children}</OrganizationScope>;
}
