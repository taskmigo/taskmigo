"use client";

import { useQuery } from "@tanstack/react-query";
import type { CommentRevision } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import { useInstantText } from "#/features/account/time-zone/use-time-zone.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { HistoryDiffView } from "../tickets/HistoryDiffView";
import { compareText } from "../tickets/ticket-history-model";
import { revisionsQuery } from "./discussion-queries";

/** Every state of a comment, the newest first, each compared with the one before it. */
export function RevisionsDialog({
  ticketId,
  discussionId,
  commentId,
  dialog,
}: {
  ticketId: string;
  discussionId: string;
  commentId: string;
  dialog: DialogControl<void>;
}) {
  const t = useTranslations("tickets.discussions.revisions");
  const sdk = useSDK();
  const errorText = useErrorText();
  const resource = useQuery(revisionsQuery(sdk, ticketId, discussionId, commentId));
  const revisions = resource.data?.data ?? [];

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {resource.isPending && <p role="status">{t("loading")}</p>}
        {resource.isError && (
          <Alert variant="destructive">
            <AlertTitle>{errorText(resource.error, t("failed"))}</AlertTitle>
            <AlertDescription>
              <Button variant="outline" onClick={() => void resource.refetch()}>
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        <ol className="min-w-0 space-y-4">
          {revisions.toReversed().map((revision) => (
            <Revision
              key={revision.number}
              revision={revision}
              previous={revisions.find((other) => other.number === revision.number - 1)}
            />
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

function Revision({ revision, previous }: { revision: CommentRevision; previous: CommentRevision | undefined }) {
  const t = useTranslations("tickets.discussions.revisions");
  const unknown = useTranslations("tickets.discussions")("unknownAuthor");
  const instant = useInstantText();
  const editor = revision.editor.displayName ?? unknown;
  const comparable = previous && compareText(previous.body, revision.body).kind === "diff";

  return (
    <li className="min-w-0 space-y-2">
      <h3 className="text-sm font-medium break-words">
        {previous ? t("revision", { number: revision.number }) : t("original")} · {editor} ·{" "}
        {instant(revision.createdAt)}
      </h3>
      {comparable ? (
        <HistoryDiffView
          before={previous.body}
          after={revision.body}
          label={t("changes", { number: revision.number })}
          unchangedLines={t("unchangedLines", { count: "$" })}
          showWhitespace={false}
        />
      ) : (
        // Plain text, so that nothing a comment contains is run or loaded.
        <pre className="rounded-md border bg-card p-3 font-mono text-sm break-words whitespace-pre-wrap">
          {revision.body}
        </pre>
      )}
    </li>
  );
}
