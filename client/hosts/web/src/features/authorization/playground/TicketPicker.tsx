"use client";

import { useSDK } from "@taskmigo/sdk-react";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SearchDialog } from "#/features/shared/search/SearchDialog.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useSearchQuery } from "#/internal/shared/resources/use-search-query.ts";

/** Picks a Ticket whose attributes replace the resource of an input. The Ticket itself is only read. */
export function TicketPicker({
  organizationId,
  onPick,
  dialog,
}: {
  organizationId: string;
  /** Uses the Ticket and resolves to whether it could. */
  onPick: (id: string) => Promise<boolean>;
  dialog: DialogControl;
}) {
  const t = useTranslations("statementPlayground.ticket");
  const sdk = useSDK();
  const errorText = useErrorText();
  const [search, setSearch] = useState("");

  const query = useSearchQuery({
    queryKey: ["statementPlayground", "tickets", organizationId],
    search,
    page: 1,
    active: dialog.root.open,
    read: async (term, signal) =>
      unwrapSdkResult(
        await sdk.tickets.list({ page: 1, pageSize: 10, organizationId, ...(term && { search: term }) }, { signal }),
      ).data,
  });

  const pick = async (id: string) =>
    dialog.run(async () => {
      if (await onPick(id)) {
        dialog.close();
      }
    });

  return (
    <SearchDialog
      dialog={dialog}
      title={t("title")}
      description={t("description")}
      label={t("search")}
      placeholder={t("search")}
      search={search}
      onSearch={(next) => {
        setSearch(next);
        dialog.clearError();
      }}
      searching={query.searching}
      error={errorText(dialog.error ?? query.error)}
      retry={dialog.error ? undefined : query.retry}
      none={query.data?.length === 0 ? t("none") : undefined}
    >
      <ul>
        {query.data?.map((ticket) => (
          <li key={ticket.id}>
            <button
              type="button"
              disabled={dialog.pending}
              className="flex min-h-9 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent pointer-coarse:min-h-11"
              onClick={() => void pick(ticket.id)}
            >
              <span className="min-w-0 flex-1 break-words">{ticket.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{ticket.status}</span>
            </button>
          </li>
        ))}
      </ul>
    </SearchDialog>
  );
}
