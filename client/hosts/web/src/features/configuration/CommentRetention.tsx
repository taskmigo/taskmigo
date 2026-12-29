"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useForm, useSelector } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { Form } from "#/internal/shared/Form.tsx";
import { isRefused, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

const retentionKey = ["configuration", "comment-retention"] as const;
const maxDays = 3650;

/** How long deleted comments stay restorable. */
export function CommentRetention() {
  const t = useTranslations("configuration.commentRetention");
  const sdk = useSDK();
  const errorText = useErrorText();
  const canChange = useShown(changeActions.changeCommentRetention);

  const resource = useQuery({
    queryKey: retentionKey,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.configuration.getCommentRetention({ signal })).data,
  });

  return (
    <div className="space-y-3 rounded-lg border p-5">
      <h2 className="font-medium">{t("title")}</h2>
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
      {resource.data &&
        (canChange ? (
          <RetentionForm days={resource.data.days} />
        ) : (
          <>
            <p className="text-sm">
              {t("label")}: {t("days", { days: resource.data.days })}
            </p>
            <p className="text-sm text-muted-foreground">{t("hint")}</p>
          </>
        ))}
    </div>
  );
}

function RetentionForm({ days }: { days: number }) {
  const t = useTranslations("configuration.commentRetention");
  const sdk = useSDK();
  const errorText = useErrorText();
  const queries = useQueryClient();

  const change = useMutation({
    networkMode: "always",
    mutationFn: async (value: number) =>
      unwrapSdkResult(await sdk.configuration.changeCommentRetention({ days: value })).data,
  });

  const form = useForm({
    defaultValues: { days: String(days) },
    validators: { onSubmit: ({ value }) => (isDays(value.days) ? undefined : "invalid") },
    listeners: { onChange: () => change.reset() },
    onSubmit: async ({ value }) => {
      // The mutation keeps the error, and the form keeps its value.
      await change
        .mutateAsync(Number(value.days), {
          onSuccess: (saved) => {
            queries.setQueryData(retentionKey, saved);
            form.reset({ days: String(saved.days) });
          },
        })
        .catch(() => {});
    },
  });

  const invalid = useSelector(form.store, (state) => state.errors.length > 0);
  useWarnBeforeLeaving(() => !form.state.isDefaultValue);

  return (
    <Form form={form} className="space-y-2" noValidate>
      <Label htmlFor="comment-retention">{t("label")}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <form.Field name="days">
          {(field) => (
            <FormInput
              id="comment-retention"
              className="w-32"
              type="number"
              inputMode="numeric"
              min={1}
              max={maxDays}
              value={field.state.value}
              aria-invalid={invalid}
              disabled={change.isPending}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          )}
        </form.Field>
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? t("saving") : t("save")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t("hint")}</p>
      {invalid && (
        <p role="alert" className="text-sm text-destructive">
          {t("invalid", { max: maxDays })}
        </p>
      )}
      {change.isSuccess && (
        <p role="status" className="text-sm">
          {t("saved")}
        </p>
      )}
      {change.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(change.error, t("saveFailed"))}
        </p>
      )}
    </Form>
  );
}

function isDays(text: string) {
  const value = Number(text);

  return /^\d+$/.test(text.trim()) && value >= 1 && value <= maxDays;
}
