"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import { isRefused } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useEmailConfiguration } from "./email-queries.ts";
import { EmailServerForm } from "./EmailServerForm.tsx";

/** The mail server of the Instance and its test email. */
export function EmailView() {
  const t = useTranslations("email");
  const errorText = useErrorText();
  const resource = useEmailConfiguration();
  const data = resource.data;

  return (
    <section className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      {resource.isPending && <p role="status">{t("loading")}</p>}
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
      {data && (
        <>
          {data.setup.broker && !data.server.host && (
            <Alert>
              <AlertTitle>{t("setup.notSetUp")}</AlertTitle>
              <AlertDescription>{t("setup.noServer")}</AlertDescription>
            </Alert>
          )}
          {!data.setup.broker && (
            <Alert>
              <AlertTitle>{t("setup.notSetUp")}</AlertTitle>
              <AlertDescription>{t("setup.broker")}</AlertDescription>
            </Alert>
          )}
          {!data.setup.activeKey && (
            <Alert>
              <AlertTitle>{t("setup.activeKeyTitle")}</AlertTitle>
              <AlertDescription>{t("setup.activeKey")}</AlertDescription>
            </Alert>
          )}
          {!data.setup.publicAddress && (
            <Alert>
              <AlertTitle>{t("setup.publicAddressTitle")}</AlertTitle>
              <AlertDescription>{t("setup.publicAddress")}</AlertDescription>
            </Alert>
          )}
          <EmailServerForm configuration={data} />
        </>
      )}
    </section>
  );
}
