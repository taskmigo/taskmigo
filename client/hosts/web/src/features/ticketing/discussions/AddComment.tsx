"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { MessageSquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { MarkdownEditor } from "@taskmigo/ui/Markdown";
import { Form } from "#/internal/shared/Form.tsx";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import {
  maxTextLength,
  textProblem,
  withComment,
  withFailure,
  type ChangeDiscussions,
  type DiscussionState,
} from "./discussion-state";
import { discussionKeys, useSendText } from "./discussion-queries";
import { useProblemText } from "./use-problem-text";
import { useConfirmDiscard } from "./use-confirm-discard";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { ticketParts } from "#/features/ticketing/tickets/ticket-parts.ts";

/** The user closed the editor, so the button takes focus, also from the closing question. */
function focusButton(button: HTMLElement | null) {
  button?.focus({ preventScroll: true });
}

/** The comment was sent, so the button takes focus back from the closed editor, unless the user has moved on. */
function focusIdleButton(button: HTMLElement | null) {
  if (document.activeElement === document.body) {
    focusButton(button);
  }
}

/** The opened editor takes focus from the button that opened it. */
function focusEditor(form: HTMLFormElement | null) {
  form?.querySelector<HTMLElement>("[data-markdown-input]")?.focus({ preventScroll: true });
}

/** Composer below the comments; it keeps the text until the server confirms the comment. */
export function AddComment({
  ticketId,
  discussionId,
  state,
  onChange,
  onAdded,
}: {
  ticketId: string;
  discussionId: string;
  state: DiscussionState;
  onChange: ChangeDiscussions;
  onAdded: () => void;
}) {
  const t = useTranslations("tickets.discussions.comment");
  const readOnly = useReadOnlyWork();
  const mayComment = useShown(ticketParts.addComment);
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const draft = state.comments[discussionId];
  const [closed, setClosed] = useState<"sent" | "cancelled">();

  const write = (text: string) => onChange((current) => withComment(current, discussionId, text));
  const explain = (reason?: string) => onChange((current) => withFailure(current, discussionId, reason));

  const close = (reason: "sent" | "cancelled") => {
    onChange((current) => withFailure(withComment(current, discussionId), discussionId));
    setClosed(reason);
  };

  const { saving, send } = useSendText({
    mutationKey: discussionKeys.addComment(ticketId, discussionId),
    mutationFn: async (body: string) =>
      unwrapSdkResult(await sdk.ticketDiscussions.addComment({ ticketId, discussionId, body })),
    onSuccess: () => {
      close("sent");
      onAdded();
    },
    onError: (error) => {
      if (!recoverSession(error)) {
        explain(errorText(error) ?? t("failed"));
      }
    },
  });

  // An open editor closes too. The page keeps the draft, so it is there again if writing comments comes back.
  if (!mayComment) {
    return;
  }

  if (draft === undefined) {
    if (readOnly) {
      return;
    }

    const focus = closed === "cancelled" ? focusButton : focusIdleButton;

    return (
      <Button
        ref={closed && focus}
        type="button"
        variant="outline"
        className="w-full justify-start font-normal text-muted-foreground"
        onClick={() => write("")}
      >
        <MessageSquarePlus aria-hidden />
        {t("write")}
      </Button>
    );
  }

  return (
    <CommentForm
      draft={draft}
      failure={state.failures[discussionId]}
      saving={saving}
      onWrite={write}
      onSubmit={() => explain()}
      onSend={send}
      onCancel={() => close("cancelled")}
    />
  );
}

/** Holds the text while it is written. Each change also goes to the page, which keeps the draft when this form is gone. */
function CommentForm({
  draft,
  failure,
  saving,
  onWrite,
  onSubmit,
  onSend,
  onCancel,
}: {
  draft: string;
  failure: string | undefined;
  saving: boolean;
  onWrite: (text: string) => void;
  /** Called on each submission, also when the text cannot be sent. */
  onSubmit: () => void;
  onSend: (text: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("tickets.discussions.comment");
  const readOnly = useReadOnlyWork();
  const discard = useTranslations("tickets.discussions.discard");
  const problemText = useProblemText();
  const confirmDiscard = useConfirmDiscard();
  const [defaultValues] = useState({ body: draft });

  const form = useForm({
    defaultValues,
    validators: { onSubmit: ({ value }) => problemText(t("field"), textProblem(value.body, maxTextLength)) },
    listeners: { onChange: ({ formApi }) => onWrite(formApi.state.values.body) },
    onSubmitInvalid: onSubmit,
    onSubmit: ({ value }) => {
      onSubmit();
      onSend(value.body);
    },
  });

  const problem = useSelector(form.store, (state) => state.errorMap.onSubmit);
  const reason = problem ?? failure;

  async function cancel() {
    if (!form.state.values.body.trim() || (await confirmDiscard(discard("comment")))) {
      onCancel();
    }
  }

  return (
    <Form form={form} ref={focusEditor} className="space-y-3" noValidate>
      <form.Field name="body">
        {(field) => (
          <div className="min-w-0" inert={saving}>
            <MarkdownEditor label={t("label")} value={field.state.value} onChange={field.handleChange} />
          </div>
        )}
      </form.Field>
      {reason && (
        <Alert variant="destructive">
          <AlertTitle>{t("failed")}</AlertTitle>
          <AlertDescription>{reason}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={() => void cancel()}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={saving || readOnly}>
          {saving ? t("saving") : t("submit")}
        </Button>
      </div>
    </Form>
  );
}
