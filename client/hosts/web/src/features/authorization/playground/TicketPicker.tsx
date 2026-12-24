"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { SearchInput } from "@taskmigo/ui/Form";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

function Tickets({ onPick }: { onPick: (id: string) => Promise<void> }) {
  const t = useTranslations("statementPlayground.ticket");
  const sdk = useSDK();
  const errorText = useErrorText();
  const [search, setSearch] = useState("");
  const pick = useMutation({ mutationFn: onPick });

  const query = useQuery({
    queryKey: ["statementPlayground", "tickets", search.trim()],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.tickets.list({ page: 1, pageSize: 10, ...(search.trim() && { search: search.trim() }) }, { signal }),
      ).data,
  });

  const error = errorText(pick.error ?? query.error);

  return (
    <>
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
              disabled={pick.isPending}
              className="flex min-h-9 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent pointer-coarse:min-h-11"
              onClick={() => pick.mutate(ticket.id)}
            >
              <span className="min-w-0 flex-1 break-words">{ticket.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{ticket.status}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Picks a Ticket whose attributes replace the resource of an input. The Ticket itself is only read. */
export function TicketPicker({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (id: string) => Promise<void>;
}) {
  const t = useTranslations("statementPlayground.ticket");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {open && <Tickets onPick={onPick} />}
      </DialogContent>
    </Dialog>
  );
}
