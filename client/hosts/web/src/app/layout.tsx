import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { UiLabelsBridge } from "#/app/_layouts/UiLabelsBridge.tsx";
import { DocumentWorker } from "#/internal/runtime/connection/DocumentWorker.tsx";
import "./globals.css";

export const metadata: Metadata = {
  title: "Taskmigo",
  description: "Taskmigo client",
  other: {
    "taskmigo-application": "taskmigo-client",
    "taskmigo-version": process.env["TASKMIGO_BUILD_VERSION"] ?? "unknown",
    "taskmigo-revision": process.env["TASKMIGO_BUILD_REVISION"] ?? "unknown",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider>
          <UiLabelsBridge>
            <DocumentWorker>{children}</DocumentWorker>
          </UiLabelsBridge>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
