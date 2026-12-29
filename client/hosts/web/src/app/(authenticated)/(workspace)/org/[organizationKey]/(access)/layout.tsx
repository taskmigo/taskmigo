import type { ReactNode } from "react";

import { OrganizationAccessScope } from "#/app/_layouts/workspace/OrganizationScope.tsx";

export default function OrganizationAccessLayout({ children }: { children: ReactNode }) {
  return <OrganizationAccessScope>{children}</OrganizationAccessScope>;
}
