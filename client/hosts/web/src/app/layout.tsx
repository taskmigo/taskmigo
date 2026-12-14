import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { DocumentWorker } from "#/internal/runtime/connection/DocumentWorker.tsx";
import { QueryProvider } from "#/internal/runtime/query/QueryProvider.tsx";
import { readRuntimeRevision } from "#/internal/server/development/runtime-revision.ts";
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
  const revision =
    process.env.NODE_ENV === "development" ? await readRuntimeRevision().catch(() => undefined) : undefined;

  return (
    <html lang="en" className={GeistSans.variable} suppressHydrationWarning>
      <body>
        <DocumentWorker revision={revision}>
          <QueryProvider>{children}</QueryProvider>
        </DocumentWorker>
      </body>
    </html>
  );
}
