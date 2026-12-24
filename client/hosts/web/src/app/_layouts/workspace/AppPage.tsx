"use client";

import type { AppPage as AppPageContent } from "@taskmigo/protocol";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { AppPageView } from "#/features/apps/AppPageView.tsx";
import type { SdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { workspacePages } from "#/routes.ts";
import { PageTitle } from "./PageTitle.tsx";

/** Shows a page that an installed app describes, or why it cannot be shown. */
export function AppPage({ result, userId }: { result: SdkResult<AppPageContent>; userId: string }) {
  if (!result.ok) {
    return <AppPageFailure status={result.status} />;
  }

  const { parents, title } = result.value;

  return (
    <AppPageView
      page={{ ...result.value, pages: { ...result.value.pages, ...workspacePages } }}
      userId={userId}
      renderTitle={(state) => (
        <PageTitle parents={parents} title={state?.title ?? title} loading={state?.loading ?? false} />
      )}
    />
  );
}

/** The backend answers 404 for a page that the user may not see. */
function AppPageFailure({ status }: { status: number }) {
  const errors = useTranslations("errors");
  const connection = useTranslations("connection");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const denied = status === 403 || status === 404;

  return (
    <Alert variant="destructive">
      <AlertTitle>{denied ? errors("forbidden") : errors("unavailable")}</AlertTitle>
      {!denied && (
        <Button variant="outline" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
          {connection("retry")}
        </Button>
      )}
    </Alert>
  );
}
