"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

export function ConfigurationView() {
  const t = useTranslations("configuration");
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
        <div className="rounded-lg border p-5">
          <h2 className="font-medium">{t("userRetention")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{data.retention.user}</p>
        </div>
      )}
      {resource.isError && (
        <Alert variant="destructive">
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void resource.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {resource.isPending && <p role="status">{t("loading")}</p>}
    </section>
  );
}
