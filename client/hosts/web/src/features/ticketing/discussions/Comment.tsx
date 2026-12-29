"use client";

import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DiscussionComment } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { MarkdownContent, MarkdownEditor } from "@taskmigo/ui/Markdown";
import { Instant } from "#/features/account/time-zone/Instant.tsx";
import { useInstantText } from "#/features/account/time-zone/use-time-zone.ts";
import { PersonAvatar } from "#/features/identity/PersonParts.tsx";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { ticketParts } from "#/features/ticketing/tickets/ticket-parts.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { Form } from "#/internal/shared/Form.tsx";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { discussionKeys, useSendText } from "./discussion-queries";
import {
  maxTextLength,
  textProblem,
  withEdit,
  withFailure,
  type ChangeDiscussions,
  type CommentEdit,
  type DiscussionState,
} from "./discussion-state";
import { RevisionsDialog } from "./RevisionsDialog";
import { useConfirmDiscard } from "./use-confirm-discard";
import { useProblemText } from "./use-problem-text";

interface CommentLocation {
  ticketId: string;
  discussionId: string;
}

/** One comment, with who wrote it and when in a header of its own, and what the viewer may do with it. */
export function Comment({
  ticketId,
  discussionId,
  comment,
  state,
  onChange,
}: CommentLocation & { comment: DiscussionComment; state: DiscussionState; onChange: ChangeDiscussions }) {
  const t = useTranslations("tickets.discussions");
  const instant = useInstantText();
  const readOnly = useReadOnlyWork();
  const { author, createdAt, body, deletion, editedAt, permissions } = comment;
  const showsEdit = useShown(ticketParts.editComment);
  const mayEdit = showsEdit && permissions.edit;
  const mayDelete = useShown(ticketParts.deleteComment) && permissions.delete;
  const maySeeRevisions = useShown(ticketParts.commentRevisions);
  const name = author.displayName ?? t("unknownAuthor");
  const { open } = useDialogs();
  const draft = state.edits[comment.id];
  // An open editor closes when editing is hidden. The page keeps the draft.
  const editing = draft !== undefined && !deletion && showsEdit;
  let content;

  if (deletion) {
    content = (
      <>
        <Tombstone ticketId={ticketId} discussionId={discussionId} comment={comment} />
        {draft && (
          <UnsavedEdit
            text={draft.body}
            onDiscard={() => onChange((current) => withFailure(withEdit(current, comment.id), comment.id))}
          />
        )}
      </>
    );
  } else if (editing) {
    content = (
      <EditComment
        ticketId={ticketId}
        discussionId={discussionId}
        comment={comment}
        draft={draft}
        failure={state.failures[comment.id]}
        onChange={onChange}
      />
    );
  } else {
    content = (
      <>
        <div className="p-3 break-words sm:p-4">
          <MarkdownContent value={body ?? ""} />
        </div>
        {!readOnly && (mayEdit || mayDelete) && (
          <div className="flex flex-wrap justify-end gap-2 px-3 pb-2 sm:px-4">
            {mayEdit && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  onChange((current) => withEdit(current, comment.id, { body: body ?? "", version: comment.version }))
                }
              >
                <Pencil aria-hidden />
                {t("edit.action")}
              </Button>
            )}
            {mayDelete && (
              <DeleteComment
                ticketId={ticketId}
                discussionId={discussionId}
                commentId={comment.id}
                onDeleted={() => onChange((current) => withFailure(withEdit(current, comment.id), comment.id))}
              />
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <article className="min-w-0 overflow-hidden rounded-lg border bg-background text-foreground">
      <header className="flex items-center gap-2.5 border-b bg-muted/50 px-3 py-2 sm:px-4">
        <PersonAvatar person={{ displayName: author.displayName ?? undefined }} className="size-7 shrink-0 text-xs" />
        <p className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="font-semibold break-words">{name}</span>
          <span className="text-xs text-muted-foreground">
            <Instant at={createdAt} />
          </span>
        </p>
        {editedAt && !deletion && maySeeRevisions && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={t("edited", { date: instant(editedAt) })}
            title={t("edited", { date: instant(editedAt) })}
            onClick={() => void open(RevisionsDialog, { ticketId, discussionId, commentId: comment.id })}
          >
            <Pencil aria-hidden />
          </Button>
        )}
      </header>
      {content}
    </article>
  );
}

/** Text that was still being edited when the comment was deleted, kept until its writer discards it. */
function UnsavedEdit({ text, onDiscard }: { text: string; onDiscard: () => void }) {
  const t = useTranslations("tickets.discussions.edit");

  return (
    <div className="space-y-2 border-t p-3 sm:p-4">
      <Alert variant="destructive">
        <AlertTitle>{t("deleted")}</AlertTitle>
        <AlertDescription className="break-words whitespace-pre-wrap">{text}</AlertDescription>
      </Alert>
      <Button type="button" variant="outline" size="sm" onClick={onDiscard}>
        {t("discard")}
      </Button>
    </div>
  );
}

/** Reads the comments again, after a change and after a refused one, so that the screen shows the current state. */
function useReloadComments({ ticketId, discussionId }: CommentLocation) {
  const queries = useQueryClient();

  return () => queries.invalidateQueries({ queryKey: discussionKeys.one(ticketId, discussionId) });
}

function DeleteComment({
  ticketId,
  discussionId,
  commentId,
  onDeleted,
}: CommentLocation & { commentId: string; onDeleted: () => void }) {
  const t = useTranslations("tickets.discussions.delete");
  const sdk = useSDK();
  const errorText = useErrorText();
  const reload = useReloadComments({ ticketId, discussionId });
  const { confirm } = useDialogs();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() =>
        void confirm({
          title: t("title"),
          description: t("description"),
          confirmLabel: t("confirm"),
          cancelLabel: t("cancel"),
          pendingLabel: t("pending"),
          onConfirm: async () => {
            try {
              unwrapSdkResult(await sdk.ticketDiscussions.deleteComment({ commentId }));
            } catch (error) {
              void reload();
              throw error;
            }
            onDeleted();
            await reload();
          },
          failure: (error) => ({ title: errorText(error) ?? t("failed") }),
        })
      }
    >
      <Trash2 aria-hidden />
      {t("action")}
    </Button>
  );
}

function Tombstone({
  ticketId,
  discussionId,
  comment: { id, deletion, permissions },
}: CommentLocation & { comment: DiscussionComment }) {
  const t = useTranslations("tickets.discussions.deleted");
  const readOnly = useReadOnlyWork();
  const mayRestore = useShown(ticketParts.restoreComment);
  const unknown = useTranslations("tickets.discussions")("unknownAuthor");
  const instant = useInstantText();
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const reload = useReloadComments({ ticketId, discussionId });

  const restore = useMutation({
    networkMode: "always",
    mutationFn: async () => unwrapSdkResult(await sdk.ticketDiscussions.restoreComment({ commentId: id })),
    onSuccess: reload,
    onError: (error) => {
      recoverSession(error);
      void reload();
    },
  });

  if (!deletion) {
    return;
  }

  return (
    <div className="space-y-2 p-3 sm:p-4">
      <p className="text-muted-foreground italic">{t("text")}</p>
      <p className="text-xs break-words text-muted-foreground">
        {t("by", { name: deletion.deletedBy.displayName ?? unknown, date: instant(deletion.deletedAt) })}{" "}
        {deletion.restorable ? t("until", { date: instant(deletion.expiresAt) }) : t("expired")}
      </p>
      {restore.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(restore.error, t("restoreFailed"))}
        </p>
      )}
      {permissions.restore && mayRestore && !readOnly && (
        <Button type="button" variant="outline" size="sm" disabled={restore.isPending} onClick={() => restore.mutate()}>
          <RotateCcw aria-hidden />
          {restore.isPending ? t("restoring") : t("restore")}
        </Button>
      )}
    </div>
  );
}

/** The editor of a comment. The page keeps the draft, so that it survives other views. */
function EditComment({
  ticketId,
  discussionId,
  comment,
  draft,
  failure,
  onChange,
}: CommentLocation & {
  comment: DiscussionComment;
  draft: CommentEdit;
  failure: string | undefined;
  onChange: ChangeDiscussions;
}) {
  const t = useTranslations("tickets.discussions.edit");
  const readOnly = useReadOnlyWork();
  const discard = useTranslations("tickets.discussions.discard");
  const problemText = useProblemText();
  const confirmDiscard = useConfirmDiscard();
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const reload = useReloadComments({ ticketId, discussionId });
  // Someone changed the comment since the editor opened: the current text is shown before it can be replaced.
  const outdated = comment.version !== draft.version;

  const write = (body: string) =>
    onChange((current) => withEdit(current, comment.id, { body, version: draft.version }));

  const explain = (reason?: string) => onChange((current) => withFailure(current, comment.id, reason));
  const close = () => onChange((current) => withFailure(withEdit(current, comment.id), comment.id));

  const { saving, send } = useSendText({
    mutationKey: [...discussionKeys.one(ticketId, discussionId), "editComment", comment.id],
    mutationFn: async (body: string) =>
      unwrapSdkResult(
        await sdk.ticketDiscussions.editComment({ commentId: comment.id, body, version: comment.version }),
      ),
    onSuccess: async () => {
      await reload();
      close();
    },
    onError: (error) => {
      if (error instanceof SdkRequestError && error.status === 409) {
        void reload();
      }
      if (!recoverSession(error)) {
        explain(errorText(error) ?? t("failed"));
      }
    },
  });

  // The page owns the text, so the form only takes over the submission.
  const form = useForm({
    onSubmit: () => {
      const problem = problemText(t("field"), textProblem(draft.body, maxTextLength));
      explain(problem);

      if (!problem) {
        send(draft.body);
      }
    },
  });

  async function cancel() {
    if (draft.body === comment.body || (await confirmDiscard(discard("edit")))) {
      close();
    }
  }

  return (
    <Form form={form} className="space-y-3 p-3 sm:p-4" noValidate>
      {outdated && (
        <Alert>
          <AlertTitle>{t("outdated")}</AlertTitle>
          <AlertDescription className="break-words">
            <MarkdownContent value={comment.body ?? ""} />
          </AlertDescription>
        </Alert>
      )}
      <div className="min-w-0" inert={saving}>
        <MarkdownEditor label={t("label")} value={draft.body} onChange={write} />
      </div>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{t("failed")}</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={() => void cancel()}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={saving || readOnly}>
          {saving ? t("saving") : t("save")}
        </Button>
      </div>
    </Form>
  );
}
