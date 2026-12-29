"use client";

import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { SearchInput } from "@taskmigo/ui/Form";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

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

  const query = useQuery({
    queryKey: ["statementPlayground", "tickets", organizationId, search.trim()],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.tickets.list(
          { page: 1, pageSize: 10, organizationId, ...(search.trim() && { search: search.trim() }) },
          { signal },
        ),
      ).data,
  });

  const error = errorText(dialog.error ?? query.error);

  const pick = async (id: string) =>
    dialog.run(async () => {
      if (await onPick(id)) {
        dialog.close();
      }
    });

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <SearchInput
          aria-label={t("search")}
          placeholder={t("search")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {query.isPending && <p role="status">{t("loading")}</p>}
        {query.data?.length === 0 && <p className="text-sm text-muted-foreground">{t("none")}</p>}
        <ul className="min-h-0 flex-1 overflow-y-auto">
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
      </DialogContent>
    </Dialog>
  );
}
