"use client";

import { Button } from "@taskmigo/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ChangeDiscussions, DiscussionState } from "../discussions/discussion-state";
import { TicketDiscussions } from "../discussions/TicketDiscussions";
import type { TemplateField } from "./ticket-form-values";
import { TicketHistory } from "./TicketHistory";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { ticketParts } from "./ticket-parts.ts";

/** What people said about a Ticket and what changed in it. */
export function TicketActivity({
  ticketId,
  fields,
  discussions,
  onDiscussionsChange,
}: {
  ticketId: string;
  fields: TemplateField[];
  discussions: DiscussionState;
  onDiscussionsChange: ChangeDiscussions;
}) {
  const t = useTranslations("tickets");
  const readOnly = useReadOnlyWork();
  const [chosen, setChosen] = useState<unknown>("discussions");
  const canDiscuss = useShown(ticketParts.discussions);
  const canSeeHistory = useShown(ticketParts.history);
  const canCreate = useShown(ticketParts.createDiscussion) && !readOnly;
  if (!canDiscuss && !canSeeHistory) {
    return;
  }

  const onlyTab = canDiscuss ? "discussions" : "history";
  const tab = canDiscuss && canSeeHistory ? chosen : onlyTab;
  // A form for a discussion that may no longer be started closes.
  const view = discussions.view.kind === "create" && !canCreate ? { kind: "list" as const } : discussions.view;

  return (
    <Tabs value={tab} onValueChange={setChosen}>
      <div className="flex items-end justify-between gap-3 border-b">
        <TabsList aria-label={t("activity.label")} className="-mb-px border-b-0">
          {canDiscuss && <TabsTrigger value="discussions">{t("activity.discussions")}</TabsTrigger>}
          {canSeeHistory && <TabsTrigger value="history">{t("activity.history")}</TabsTrigger>}
        </TabsList>
        {canCreate && tab === "discussions" && view.kind === "list" && (
          <Button
            type="button"
            size="sm"
            className="mb-1.5 max-sm:w-11 max-sm:px-0"
            aria-label={t("discussions.new")}
            onClick={() => onDiscussionsChange((current) => ({ ...current, view: { kind: "create" } }))}
          >
            <Plus aria-hidden />
            <span className="max-sm:hidden">{t("discussions.new")}</span>
          </Button>
        )}
      </div>
      {/* Stays mounted, so the open discussion is still open after a look at the history. */}
      {canDiscuss && (
        <TabsContent value="discussions" keepMounted className="pt-4">
          <TicketDiscussions ticketId={ticketId} state={{ ...discussions, view }} onChange={onDiscussionsChange} />
        </TabsContent>
      )}
      {canSeeHistory && (
        <TabsContent value="history" className="pt-4">
          <section aria-label={t("history.label")}>
            <TicketHistory ticketId={ticketId} fields={fields} />
          </section>
        </TabsContent>
      )}
    </Tabs>
  );
}
