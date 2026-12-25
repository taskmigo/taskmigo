"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { MarkdownContent } from "@taskmigo/ui/Markdown";
import { useInstantText } from "#/features/account/time-zone/use-time-zone.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { NumberedPagination } from "../NumberedPagination";
import { AddComment } from "./AddComment";
import { Comment } from "./Comment";
import type { ChangeDiscussions, DiscussionState } from "./discussion-state";
import { commentListQuery, discussionKeys, discussionQuery, isDenied, lastCommentPage } from "./discussion-queries";
import { ViewHeading } from "./ViewHeading";

export function DiscussionDetail({
  ticketId,
  discussionId,
  state,
  onChange,
  focusOnMount,
  onBack,
}: {
  ticketId: string;
  discussionId: string;
  state: DiscussionState;
  onChange: ChangeDiscussions;
  focusOnMount: boolean;
  onBack: () => void;
}) {
  const t = useTranslations("tickets.discussions");
  const instant = useInstantText();
  const sdk = useSDK();
  const queries = useQueryClient();
  const errorText = useErrorText();
  const resource = useQuery(discussionQuery(sdk, ticketId, discussionId));
  const discussion = resource.data?.data;

  /** Shows the page that holds the new comment, with the counts that include it. */
  async function showNewComment() {
    await queries.invalidateQueries({ queryKey: discussionKeys.one(ticketId, discussionId) });
    const updated = queries.getQueryData(discussionQuery(sdk, ticketId, discussionId).queryKey);
    if (updated) {
      onChange((current) =>
        current.view.kind === "detail" && current.view.discussionId === discussionId
          ? { ...current, commentPage: lastCommentPage(updated.data.commentCount) }
          : current,
      );
    }
  }

  let body;
  if (resource.isPending) {
    body = <p role="status">{t("view.loading")}</p>;
  } else if (discussion) {
    body = (
      <>
        <div className="space-y-1">
          <ViewHeading focus={focusOnMount} className="text-xl font-semibold tracking-tight break-words">
            {discussion.title}
          </ViewHeading>
          <p className="text-sm break-words text-muted-foreground">
            {t("startedBy", {
              author: discussion.author.displayName ?? t("unknownAuthor"),
              date: instant(discussion.createdAt),
            })}
          </p>
        </div>
        <div className="pb-2 break-words">
          <MarkdownContent value={discussion.description} />
        </div>
        <Comments
          ticketId={ticketId}
          discussionId={discussionId}
          count={discussion.commentCount}
          page={state.commentPage}
          onPageChange={(commentPage) => onChange((current) => ({ ...current, commentPage }))}
        />
        <AddComment
          ticketId={ticketId}
          discussionId={discussionId}
          state={state}
          onChange={onChange}
          onAdded={() => void showNewComment()}
        />
      </>
    );
  } else {
    body = (
      <Alert variant="destructive">
        <AlertTitle>
          {errorText(resource.error, isDenied(resource.error) ? t("view.missing") : t("view.failed"))}
        </AlertTitle>
        <AlertDescription>
          <Button variant="outline" onClick={() => void resource.refetch()}>
            {t("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" className="-ml-2" onClick={onBack}>
        <ArrowLeft aria-hidden />
        {t("back")}
      </Button>
      {body}
    </div>
  );
}

/** Comments of a discussion, oldest first. */
function Comments({
  ticketId,
  discussionId,
  count,
  page,
  onPageChange,
}: {
  ticketId: string;
  discussionId: string;
  count: number;
  page: number;
  onPageChange: (page: number) => void;
}) {
  const t = useTranslations("tickets.discussions");
  const sdk = useSDK();
  const errorText = useErrorText();
  const resource = useQuery(commentListQuery(sdk, ticketId, discussionId, page));
  const totalPages = resource.data?.meta.pagination?.offset.totalPages ?? 1;

  let body;
  if (resource.isPending || resource.isPlaceholderData) {
    body = <p role="status">{t("view.commentsLoading")}</p>;
  } else if (isDenied(resource.error)) {
    body = <p role="status">{errorText(resource.error, t("denied"))}</p>;
  } else if (resource.isError) {
    body = (
      <Alert variant="destructive">
        <AlertTitle>{errorText(resource.error, t("view.commentsFailed"))}</AlertTitle>
        <AlertDescription>
          <Button variant="outline" onClick={() => void resource.refetch()}>
            {t("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (resource.data.data.length === 0) {
    body = undefined;
  } else {
    body = (
      <ol className="space-y-3">
        {resource.data.data.map((comment) => (
          <li key={comment.id}>
            <Comment comment={comment} />
          </li>
        ))}
      </ol>
    );
  }

  return (
    <section aria-label={t("view.comments")} className="space-y-3">
      <h3 className="flex items-center gap-3 text-sm font-medium text-muted-foreground after:h-px after:flex-1 after:bg-border">
        {t("comments", { count })}
      </h3>
      {body}
      {totalPages > 1 && (
        <NumberedPagination label={t("view.pagination")} current={page} total={totalPages} onChange={onPageChange} />
      )}
    </section>
  );
}
