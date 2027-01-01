"use client";

import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import type { EmailConfiguration, EmailTest } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useLocale, useTranslations } from "next-intl";
import { Instant } from "#/features/account/time-zone/Instant.tsx";
import { Form } from "#/internal/shared/Form.tsx";
import { isExpiredSession, SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { isStalled, reasonKey } from "./email-model.ts";
import { configurationKey, testKey, useEmailTest } from "./email-queries.ts";

type Properties = {
  configuration: EmailConfiguration;
  /** Whether the form above holds changes that a test would not use. */
  unsaved: boolean;
  canSend: boolean;
};

/** Sends a test email with the saved configuration and shows how the last one went. */
export function EmailTestSection({ configuration, unsaved, canSend }: Properties) {
  const t = useTranslations("email.test");
  const errorText = useErrorText();
  const resource = useEmailTest();
  const test = resource.data?.test;

  return (
    <section className="space-y-4 rounded-lg border p-5" aria-labelledby="email-test-title">
      <h2 id="email-test-title" className="font-medium">
        {t("title")}
      </h2>
      {resource.isPending && <p role="status">{t("loading")}</p>}
      {resource.isError && (
        <Alert variant="destructive">
          <AlertTitle>{errorText(resource.error, t("refreshFailed"))}</AlertTitle>
          <AlertDescription>
            <Button type="button" variant="outline" onClick={() => void resource.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {canSend && resource.data && (
        <SendForm
          configuration={configuration}
          unsaved={unsaved}
          suggested={resource.data.suggestedEmail ?? ""}
          sending={test?.state === "SENDING"}
        />
      )}
      {test && <LastResult test={test} readAt={resource.dataUpdatedAt} />}
    </section>
  );
}

function SendForm({
  configuration,
  unsaved,
  suggested,
  sending,
}: {
  configuration: EmailConfiguration;
  unsaved: boolean;
  suggested: string;
  sending: boolean;
}) {
  const t = useTranslations("email.test");
  const sdk = useSDK();
  const locale = useLocale();
  const errorText = useErrorText();
  const queries = useQueryClient();
  const { server, setup } = configuration;

  const send = useMutation({
    networkMode: "always",
    mutationFn: async (recipientEmail: string) =>
      unwrapSdkResult(await sdk.email.sendTest({ version: server.version, recipientEmail, language: locale })).data,
    onSettled: () => queries.invalidateQueries({ queryKey: testKey }),
    onError: () => queries.invalidateQueries({ queryKey: configurationKey }),
  });

  const form = useForm({
    defaultValues: { address: suggested },
    listeners: { onChange: () => send.reset() },
    onSubmit: async ({ value }) => {
      // The mutation keeps the error, and the form keeps its value.
      await send.mutateAsync(value.address.trim()).catch(() => {});
    },
  });

  const blocked = blockedBy();

  function blockedBy() {
    if (!server.host) {
      return t("blocked.nothingSaved");
    }

    if (unsaved) {
      return t("blocked.unsaved");
    }

    if (server.passwordSet && !server.passwordUsable) {
      return t("blocked.keyUnavailable");
    }

    if (!setup.broker) {
      return t("blocked.broker");
    }

    return sending ? t("blocked.sending") : undefined;
  }

  const status = send.error instanceof SdkRequestError ? send.error.status : undefined;

  function refusal() {
    if (status === 429) {
      return t("tooMany");
    }

    if (status === 409) {
      return t("conflict");
    }

    return status === 422 ? t("invalidAddress") : t("failed");
  }

  return (
    <Form form={form} className="space-y-2" noValidate>
      <Label htmlFor="email-test-address">{t("address")}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <form.Field name="address">
          {(field) => (
            <FormInput
              id="email-test-address"
              type="email"
              className="w-full sm:w-80"
              value={field.state.value}
              aria-invalid={status === 422}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          )}
        </form.Field>
        <Button type="submit" disabled={!!blocked || send.isPending} aria-describedby="email-test-blocked">
          {send.isPending ? t("requesting") : t("send")}
        </Button>
      </div>
      <p id="email-test-blocked" className="text-sm text-muted-foreground">
        {blocked}
      </p>
      {send.error && !isExpiredSession(send.error) && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(send.error, refusal())}
        </p>
      )}
    </Form>
  );
}

function LastResult({ test, readAt }: { test: EmailTest; readAt: number }) {
  const t = useTranslations("email.test");
  const key = reasonKey(test.reason);

  return (
    <div className="space-y-1 border-t pt-4 text-sm">
      <h3 className="font-medium">{t("last")}</h3>
      {test.recipientEmail && <p className="wrap-anywhere">{t("to", { address: test.recipientEmail })}</p>}
      <p>
        {t("requested")} <Instant at={test.requestedAt} />
      </p>
      {/* Only a change of state or reason changes this text, so nothing else is announced. */}
      <div role="status">
        <p className="font-medium">{t(`states.${test.state}`)}</p>
        {key && <p>{t(`reasons.${key}`)}</p>}
      </div>
      {test.state === "RETRYING" && test.nextAttemptAt && (
        <p>
          {t("nextAttempt")} <Instant at={test.nextAttemptAt} />
        </p>
      )}
      {isStalled(test, readAt) && <p>{t("stalled")}</p>}
      {test.earlierConfiguration && <p className="text-muted-foreground">{t("earlier")}</p>}
    </div>
  );
}
