"use client";

import { useQuery } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DiscussionSummary } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { OrderSelect } from "#/features/account/OrderSelect.tsx";
import { useSortOrder } from "#/features/account/use-sort-order.ts";
import { useInstantText } from "#/features/account/time-zone/use-time-zone.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { NumberedPagination } from "../NumberedPagination";
import { discussionListQuery, isDenied } from "./discussion-queries";
import { ViewHeading } from "./ViewHeading";

/** Discussions by the time they were started. */
export function DiscussionList({
  ticketId,
  page,
  onPageChange,
  focusOnMount,
  onOpen,
}: {
  ticketId: string;
  page: number;
  onPageChange: (page: number) => void;
  focusOnMount: boolean;
  onOpen: (discussionId: string) => void;
}) {
  const t = useTranslations("tickets.discussions");
  const tab = useTranslations("tickets.activity");
  const sdk = useSDK();
  const errorText = useErrorText();
  const { order, saved, setOverride } = useSortOrder("discussionOrder", "desc");
  const resource = useQuery(discussionListQuery(sdk, ticketId, page, order));
  const discussions = resource.data?.data ?? [];
  const totalPages = resource.data?.meta.pagination?.offset.totalPages ?? 1;

  /** A temporary order ends with the list, so its page number would point elsewhere when the list returns. */
  function open(discussionId: string) {
    if (order !== saved) {
      onPageChange(1);
    }
    onOpen(discussionId);
  }

  let body;
  if (resource.isPending || resource.isPlaceholderData) {
    body = <p role="status">{t("loading")}</p>;
  } else if (isDenied(resource.error)) {
    body = <p role="status">{errorText(resource.error, t("denied"))}</p>;
  } else if (resource.isError) {
    body = (
      <Alert variant="destructive">
        <AlertTitle>{errorText(resource.error, t("failed"))}</AlertTitle>
        <AlertDescription>
          <Button variant="outline" onClick={() => void resource.refetch()}>
            {t("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (discussions.length === 0) {
    body = (
      <div role="status" className="rounded-lg border border-dashed px-4 py-8 text-center">
        <MessageSquare aria-hidden className="mx-auto size-5 text-muted-foreground" />
        <p className="mt-3 font-medium">{t("empty")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("emptyHint")}</p>
      </div>
    );
  } else {
    body = (
      <ol className="space-y-2">
        {discussions.map((discussion) => (
          <DiscussionRow key={discussion.id} discussion={discussion} onOpen={() => open(discussion.id)} />
        ))}
      </ol>
    );
  }

  return (
    <div className="space-y-4">
      <ViewHeading focus={focusOnMount} className="sr-only">
        {tab("discussions")}
      </ViewHeading>
      <OrderSelect
        className="flex flex-wrap items-center justify-end gap-2"
        label={t("sortBy")}
        value={order}
        onChange={(next) => {
          setOverride(next);
          onPageChange(1);
        }}
      />
      {body}
      {totalPages > 1 && (
        <NumberedPagination label={t("pagination")} current={page} total={totalPages} onChange={onPageChange} />
      )}
    </div>
  );
}

function DiscussionRow({ discussion, onOpen }: { discussion: DiscussionSummary; onOpen: () => void }) {
  const t = useTranslations("tickets.discussions");
  const instant = useInstantText();

  return (
    <li className="min-w-0 overflow-hidden rounded-lg border bg-card text-card-foreground">
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 p-3 text-left hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <span className="min-w-0 flex-1 basis-64">
          <span className="block font-medium break-words">{discussion.title}</span>
          <span className="mt-0.5 block text-sm break-words text-muted-foreground">
            {discussion.author.displayName ?? t("unknownAuthor")} ·{" "}
            {t("lastActivity", {
              date: instant(discussion.lastActivityAt),
            })}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
          <MessageSquare aria-hidden className="size-4" />
          {t("comments", { count: discussion.commentCount })}
        </span>
      </button>
    </li>
  );
}
