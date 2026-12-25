"use client";

import { MessageSquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { MarkdownEditor } from "@taskmigo/ui/Markdown";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { DiscardDraft } from "./DiscardDraft";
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

/** The button takes focus back from the closed editor, unless the user has moved on. */
function focusButton(button: HTMLElement | null) {
  if (document.activeElement === document.body) {
    button?.focus({ preventScroll: true });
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
  const discussions = useTranslations("tickets.discussions");
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const problemText = useProblemText();
  const draft = state.comments[discussionId];
  const failure = state.failures[discussionId];
  const [closed, setClosed] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  const write = (text: string) => onChange((current) => withComment(current, discussionId, text));
  const explain = (reason: string | undefined) => onChange((current) => withFailure(current, discussionId, reason));

  const close = () => {
    onChange((current) => withFailure(withComment(current, discussionId), discussionId));
    setClosed(true);
  };

  const { saving, send } = useSendText({
    mutationKey: discussionKeys.addComment(ticketId, discussionId),
    mutationFn: async (body: string) =>
      unwrapSdkResult(await sdk.ticketDiscussions.addComment({ ticketId, discussionId, body })),
    onSuccess: () => {
      close();
      onAdded();
    },
    onError: (error) => {
      if (!recoverSession(error)) {
        explain(errorText(error) ?? t("failed"));
      }
    },
  });

  function submit(text: string) {
    if (saving) {
      return;
    }
    const problem = problemText(t("field"), textProblem(text, maxTextLength));
    explain(problem);
    if (!problem) {
      send(text);
    }
  }

  if (draft === undefined) {
    return (
      <Button
        ref={closed ? focusButton : undefined}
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
    <form
      ref={focusEditor}
      className="space-y-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit(draft);
      }}
    >
      <div className="min-w-0" inert={saving}>
        <MarkdownEditor label={t("label")} value={draft} onChange={write} />
      </div>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{t("failed")}</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={() => (draft.trim() ? setDiscarding(true) : close())}
        >
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? t("saving") : t("submit")}
        </Button>
      </div>
      <DiscardDraft
        title={discussions("discard.comment")}
        open={discarding}
        onOpenChange={setDiscarding}
        onDiscard={close}
      />
    </form>
  );
}
