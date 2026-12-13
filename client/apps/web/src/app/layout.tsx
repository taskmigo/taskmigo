import type { Metadata } from "next";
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
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
