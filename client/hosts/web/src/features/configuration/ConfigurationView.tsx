"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { isRefused, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { UIResource } from "#/internal/shared/ui-access/UiResource.tsx";
import { CommentRetention } from "./CommentRetention.tsx";

export function ConfigurationView() {
  const t = useTranslations("configuration");
  const errorText = useErrorText();
  const sdk = useSDK();

  const resource = useQuery({
    queryKey: ["configuration"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.configuration.get({ signal })),
  });

  const data = resource.data?.data;

  return (
    <section className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      {resource.isSuccess && data && (
        <UIResource id="configuration.detail.user-retention" label="User retention setting" context="instance">
          <div className="rounded-lg border p-5">
            <h2 className="font-medium">{t("userRetention")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{data.retention.user}</p>
          </div>
        </UIResource>
      )}
      {resource.isError && (
        <Alert variant="destructive">
          <AlertTitle>{errorText(resource.error, isRefused(resource.error) ? undefined : t("loadFailed"))}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void resource.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {resource.isPending && <p role="status">{t("loading")}</p>}
      <UIResource id="configuration.detail.comment-retention" label="Comment retention setting" context="instance">
        <CommentRetention />
      </UIResource>
    </section>
  );
}
