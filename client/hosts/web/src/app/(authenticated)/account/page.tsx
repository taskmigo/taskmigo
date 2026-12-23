import { readLocalePreference } from "#/internal/server/i18n/preference.ts";
import { setLanguage } from "#/internal/server/i18n/set-language.ts";
import { AccountView } from "./AccountView";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

export default async function AccountPage() {
  const session = await requirePageSession();

  return (
    <AccountView
      name={session.user.name ?? session.user.id}
      languagePreference={await readLocalePreference()}
      setLanguage={setLanguage}
    />
  );
}
