import type { ReactNode } from "react";

import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { SdkConnectionProvider } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  await requirePageSession();

  return <SdkConnectionProvider>{children}</SdkConnectionProvider>;
}
