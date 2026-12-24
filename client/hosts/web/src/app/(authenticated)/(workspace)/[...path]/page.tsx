import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { AppPage } from "#/app/_layouts/workspace/AppPage.tsx";
import { readAppPage } from "#/internal/server/apps/read-app-page.ts";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { returnToHeader } from "#/internal/shared/auth-navigation.ts";

/** Every page of an app. The app that owns the address describes it. */
export default async function WorkspaceAppPage({ params }: { params: Promise<{ path: string[] }> }) {
  const requestHeaders = await headers();

  // The proxy knows the addresses that apps can have, and marks each request that it lets through.
  if (!requestHeaders.has(returnToHeader)) {
    notFound();
  }

  const session = await requirePageSession();
  const { path: segments } = await params;
  const path = `/${segments.join("/")}`;

  return <AppPage key={`${session.user.id} ${path}`} result={await readAppPage(path)} userId={session.user.id} />;
}
