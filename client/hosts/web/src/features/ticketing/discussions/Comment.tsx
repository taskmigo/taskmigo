"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { DiscussionComment } from "@taskmigo/protocol";
import { MarkdownContent } from "@taskmigo/ui/Markdown";
import { PersonAvatar } from "#/features/identity/PersonParts.tsx";

/** One comment, with who wrote it and when in a header of its own. */
export function Comment({ comment: { author, createdAt, body } }: { comment: DiscussionComment }) {
  const t = useTranslations("tickets.discussions");
  const format = useFormatter();
  const name = author.displayName ?? t("unknownAuthor");

  return (
    <article className="min-w-0 overflow-hidden rounded-lg border bg-background text-foreground">
      <header className="flex items-center gap-2.5 border-b bg-muted/50 px-3 py-2 sm:px-4">
        <PersonAvatar person={{ displayName: author.displayName ?? undefined }} className="size-7 shrink-0 text-xs" />
        <p className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="font-semibold break-words">{name}</span>
          <time dateTime={createdAt} className="text-xs text-muted-foreground">
            {format.dateTime(new Date(createdAt), { dateStyle: "medium", timeStyle: "short" })}
          </time>
        </p>
      </header>
      <div className="p-3 break-words sm:p-4">
        <MarkdownContent value={body} />
      </div>
    </article>
  );
}
