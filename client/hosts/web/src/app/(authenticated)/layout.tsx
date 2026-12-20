import type { ReactNode } from "react";

import { AccountSettingsSync } from "./AccountSettingsSync";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { readLocalePreference } from "#/internal/server/i18n/preference.ts";
import { SdkConnectionProvider } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  await requirePageSession();
  const preference = await readLocalePreference();

  return (
    <SdkConnectionProvider>
      <AccountSettingsSync preference={preference} />
      {children}
    </SdkConnectionProvider>
  );
}
