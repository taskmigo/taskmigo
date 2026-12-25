"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { MarkdownEditor } from "@taskmigo/ui/Markdown";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { DiscardDraft } from "./DiscardDraft";
import {
  maxTextLength,
  maxTitleLength,
  textProblem,
  withFailure,
  type ChangeDiscussions,
  type DiscussionState,
} from "./discussion-state";
import { discussionKeys, useSendText } from "./discussion-queries";
import { useProblemText } from "./use-problem-text";
import { ViewHeading } from "./ViewHeading";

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
  const sdk = useSDK();
  const queries = useQueryClient();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const problemText = useProblemText();
  const [discarding, setDiscarding] = useState(false);
  const { title, description } = state;
  const failure = state.failures["create"];
  const explain = (reason: string | undefined) => onChange((current) => withFailure(current, "create", reason));

  const clear = () => onChange((current) => withFailure({ ...current, title: "", description: "" }, "create"));

  const discard = () => {
    clear();
    onCancel();
  };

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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }

    const problem =
      problemText(t("create.titleLabel"), textProblem(title, maxTitleLength)) ??
      problemText(t("create.description"), textProblem(description, maxTextLength));

    explain(problem);
    if (!problem) {
      send({ title, description });
    }
  }

  return (
    <form className="space-y-4" noValidate onSubmit={submit}>
      <ViewHeading focus className="text-lg font-semibold">
        {t("create.title")}
      </ViewHeading>
      <div className="space-y-2">
        <Label htmlFor="discussion-title">{t("create.titleLabel")}</Label>
        <FormInput
          id="discussion-title"
          value={title}
          required
          disabled={saving}
          onChange={({ target }) => {
            const { value } = target;
            onChange((current) => ({ ...current, title: value }));
          }}
        />
      </div>
      <div className="min-w-0" inert={saving}>
        <MarkdownEditor
          label={t("create.description")}
          value={description}
          required
          onChange={(value) => onChange((current) => ({ ...current, description: value }))}
        />
      </div>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{t("create.failed")}</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={() => (title.trim() || description.trim() ? setDiscarding(true) : discard())}
        >
          {t("create.cancel")}
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? t("create.saving") : t("create.submit")}
        </Button>
      </div>
      <DiscardDraft
        title={t("discard.discussion")}
        open={discarding}
        onOpenChange={setDiscarding}
        onDiscard={discard}
      />
    </form>
  );
}
