import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import english from "../../messages/en.json";

/// Renders client components in English with the real catalog, as the application does.
export function IntlTestProvider({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="en" messages={english}>
      {children}
    </NextIntlClientProvider>
  );
}
