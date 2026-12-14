import type { ReactNode } from "react";

import { requirePageSession } from "#/host/auth/page-session.ts";
import { AuthenticatedHost } from "#/host/AuthenticatedHost.tsx";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  await requirePageSession();

  return <AuthenticatedHost>{children}</AuthenticatedHost>;
}
