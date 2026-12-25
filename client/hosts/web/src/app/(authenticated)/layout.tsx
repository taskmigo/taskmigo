import type { ReactNode } from "react";

import { DialogOutlet, DialogProvider } from "@taskmigo/ui/Dialogs";
import { AccountSettingsSync } from "./AccountSettingsSync";
import { ConnectionScreen } from "./ConnectionScreen.tsx";
import { UnsavedChangesProvider } from "./UnsavedChangesProvider.tsx";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { readLocalePreference } from "#/internal/server/i18n/preference.ts";
import { setLanguage } from "#/internal/server/i18n/set-language.ts";
import { SdkConnectionProvider, SdkReady } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  await requirePageSession();
  const preference = await readLocalePreference();

  return (
    <DialogProvider>
      <UnsavedChangesProvider>
        <SdkConnectionProvider>
          <SdkReady>
            <AccountSettingsSync preference={preference} setLanguage={setLanguage} />
            <DialogOutlet />
          </SdkReady>
          <ConnectionScreen>{children}</ConnectionScreen>
        </SdkConnectionProvider>
      </UnsavedChangesProvider>
    </DialogProvider>
  );
}
