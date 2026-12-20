import type { ReactNode } from "react";

import { AccountLanguageSync } from "./AccountLanguageSync";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { readLocalePreference } from "#/internal/server/i18n/preference.ts";
import { SdkConnectionProvider } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const session = await requirePageSession();
  const preference = await readLocalePreference();

  return (
    <SdkConnectionProvider key={session.user.id}>
      <AccountLanguageSync preference={preference} />
      {children}
    </SdkConnectionProvider>
  );
}
