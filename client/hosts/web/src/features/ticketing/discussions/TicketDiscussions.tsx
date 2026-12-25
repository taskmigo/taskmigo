"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ChangeDiscussions, DiscussionState, DiscussionView } from "./discussion-state";
import { CreateDiscussion } from "./CreateDiscussion";
import { DiscussionDetail } from "./DiscussionDetail";
import { DiscussionList } from "./DiscussionList";

/** The discussions of one Ticket: a list, a form for a new one, and one open discussion at a time. */
export function TicketDiscussions({
  ticketId,
  state,
  onChange,
}: {
  ticketId: string;
  state: DiscussionState;
  onChange: ChangeDiscussions;
}) {
  const t = useTranslations("tickets.discussions");
  const { view } = state;
  // Moving between the views removes the control that had focus, so the new view takes it.
  const [initialView] = useState(view);
  const moved = view !== initialView;
  const show = (next: DiscussionView) => onChange((current) => ({ ...current, view: next, commentPage: 1 }));

  return (
    <section aria-label={t("label")}>
      {view.kind === "list" && (
        <DiscussionList
          ticketId={ticketId}
          page={state.listPage}
          onPageChange={(listPage) => onChange((current) => ({ ...current, listPage }))}
          focusOnMount={moved}
          onOpen={(discussionId) => show({ kind: "detail", discussionId })}
        />
      )}
      {view.kind === "create" && (
        <CreateDiscussion
          ticketId={ticketId}
          state={state}
          onChange={onChange}
          onCancel={() => show({ kind: "list" })}
        />
      )}
      {view.kind === "detail" && (
        <DiscussionDetail
          key={view.discussionId}
          ticketId={ticketId}
          discussionId={view.discussionId}
          state={state}
          onChange={onChange}
          focusOnMount={moved}
          onBack={() => show({ kind: "list" })}
        />
      )}
    </section>
  );
}
