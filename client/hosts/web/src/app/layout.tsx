import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { DocumentWorker } from "#/internal/runtime/connection/DocumentWorker.tsx";
import { QueryProvider } from "#/internal/runtime/query/QueryProvider.tsx";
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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={GeistSans.variable} suppressHydrationWarning>
      <body>
        <DocumentWorker>
          <QueryProvider>{children}</QueryProvider>
        </DocumentWorker>
      </body>
    </html>
  );
}
