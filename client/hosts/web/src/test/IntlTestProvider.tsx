import type { Locale } from "@taskmigo/foundation/locale";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import english from "../../messages/en.json";

/// Renders client components with the real English catalog, as the application does. The locale changes only formats.
export function IntlTestProvider({ locale = "en", children }: { locale?: Locale; children: ReactNode }) {
  return (
    <NextIntlClientProvider locale={locale} messages={english}>
      {children}
    </NextIntlClientProvider>
  );
}
