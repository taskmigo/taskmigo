import type { ReactNode } from "react";

import { requirePageSession } from "@/page-session";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  await requirePageSession();
  return children;
}
