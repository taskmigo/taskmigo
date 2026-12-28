"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { MarkdownEditor } from "@taskmigo/ui/Markdown";
import { Form } from "#/internal/shared/Form.tsx";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import {
  maxTextLength,
  maxTitleLength,
  textProblem,
  withFailure,
  type ChangeDiscussions,
  type DiscussionState,
} from "./discussion-state";
import { discussionKeys, useSendText } from "./discussion-queries";
import { useConfirmDiscard } from "./use-confirm-discard";
import { useProblemText } from "./use-problem-text";
import { ViewHeading } from "./ViewHeading";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";

export function CreateDiscussion({
  ticketId,
  state,
  onChange,
  onCancel,
}: {
  ticketId: string;
  state: DiscussionState;
  onChange: ChangeDiscussions;
  onCancel: () => void;
}) {
  const t = useTranslations("tickets.discussions");
  const readOnly = useReadOnlyWork();
  const sdk = useSDK();
  const queries = useQueryClient();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const problemText = useProblemText();
  const confirmDiscard = useConfirmDiscard();
  // The page keeps the draft when this form is gone, so the form starts from it and reports each change.
  const [defaultValues] = useState({ title: state.title, description: state.description });

  const explain = (reason?: string) => onChange((current) => withFailure(current, "create", reason));
  const clear = () => onChange((current) => withFailure({ ...current, title: "", description: "" }, "create"));

  const { saving, send } = useSendText({
    mutationKey: discussionKeys.create(ticketId),
    mutationFn: async (text: { title: string; description: string }) =>
      unwrapSdkResult(await sdk.ticketDiscussions.create({ ticketId, ...text })),
    onSuccess: (created) => {
      clear();
      void queries.invalidateQueries({ queryKey: discussionKeys.all(ticketId) });

      onChange((current) => ({
        ...current,
        view: { kind: "detail", discussionId: created.data.id },
        listPage: 1,
        commentPage: 1,
      }));
    },
    onError: (error) => {
      if (!recoverSession(error)) {
        explain(errorText(error) ?? t("create.failed"));
      }
    },
  });

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: ({ value }) =>
        problemText(t("create.titleLabel"), textProblem(value.title, maxTitleLength)) ??
        problemText(t("create.description"), textProblem(value.description, maxTextLength)),
    },
    listeners: {
      onChange: ({ formApi }) => {
        const { values } = formApi.state;
        onChange((current) => ({ ...current, ...values }));
      },
    },
    onSubmitInvalid: () => explain(),
    onSubmit: ({ value }) => {
      explain();
      send(value);
    },
  });

  const problem = useSelector(form.store, (current) => current.errorMap.onSubmit);
  const reason = problem ?? state.failures["create"];

  async function cancel() {
    const { title, description } = form.state.values;

    if (!(title + description).trim() || (await confirmDiscard(t("discard.discussion")))) {
      clear();
      onCancel();
    }
  }

  return (
    <Form form={form} className="space-y-4" noValidate>
      <ViewHeading focus className="text-lg font-semibold">
        {t("create.title")}
      </ViewHeading>
      <form.Field name="title">
        {(field) => (
          <div className="space-y-2">
            <Label htmlFor="discussion-title">{t("create.titleLabel")}</Label>
            <FormInput
              id="discussion-title"
              value={field.state.value}
              required
              disabled={saving}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          </div>
        )}
      </form.Field>
      <form.Field name="description">
        {(field) => (
          <div className="min-w-0" inert={saving}>
            <MarkdownEditor
              label={t("create.description")}
              value={field.state.value}
              required
              onChange={field.handleChange}
            />
          </div>
        )}
      </form.Field>
      {reason && (
        <Alert variant="destructive">
          <AlertTitle>{t("create.failed")}</AlertTitle>
          <AlertDescription>{reason}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={() => void cancel()}>
          {t("create.cancel")}
        </Button>
        <Button type="submit" disabled={saving || readOnly}>
          {saving ? t("create.saving") : t("create.submit")}
        </Button>
      </div>
    </Form>
  );
}
