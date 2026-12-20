"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@taskmigo/ui/Pagination";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

export type Choice = { id: string; displayName: string; code: string };
export type AssignmentKind = "groups" | "roles";

const pageSize = 10;

/** Pick Groups or Roles. The draft survives searching and paging and is only kept on Done. */
export function AssignmentPicker({
  kind,
  selected,
  open,
  onOpenChange,
  onDone,
  description,
}: {
  kind: AssignmentKind;
  selected: readonly Choice[];
  /** Replaces the default copy, which speaks of a new person. */
  description?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (next: Choice[]) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-3 overflow-y-auto">
        {/* Remount per opening so Cancel and Escape discard every draft change. */}
        {open && (
          <PickerBody
            kind={kind}
            selected={selected}
            description={description}
            onCancel={() => onOpenChange(false)}
            onDone={onDone}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PickerBody({
  kind,
  selected,
  onCancel,
  onDone,
  description,
}: {
  kind: AssignmentKind;
  selected: readonly Choice[];
  description?: string | undefined;
  onCancel: () => void;
  onDone: (next: Choice[]) => void;
}) {
  const t = useTranslations("people.picker");
  const sdk = useSDK();
  const errorText = useErrorText();
  const [draft, setDraft] = useState<Choice[]>([...selected]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["assignable", kind, search, page],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk[kind].list({ page, pageSize, ...(search.trim() && { search }) }, { signal })),
  });

  const items = (query.data?.data ?? []).flatMap((item) =>
    item.id ? [{ id: item.id, displayName: item.displayName ?? item.code ?? item.id, code: item.code ?? "" }] : [],
  );

  const totalPages = query.data?.meta.pagination?.offset?.totalPages ?? 1;

  function toggle(choice: Choice, on: boolean) {
    setDraft((current) =>
      on
        ? [...current.filter((item) => item.id !== choice.id), choice]
        : current.filter((item) => item.id !== choice.id),
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t(`${kind}.title`)}</DialogTitle>
        <DialogDescription>{description ?? t(`${kind}.description`)}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap gap-1" aria-label={t(`${kind}.selected`)}>
        {draft.map((choice) => (
          <Badge key={choice.id} variant="secondary">
            {choice.displayName}
          </Badge>
        ))}
      </div>
      <FormInput
        aria-label={t(`${kind}.search`)}
        placeholder={t("searchPlaceholder")}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
      />
      {query.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {errorText(query.error)}
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {query.isPending && <p role="status">{t("loading")}</p>}
      {query.isSuccess && items.length === 0 && <p className="text-sm text-muted-foreground">{t(`${kind}.none`)}</p>}
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {items.map((choice) => (
          <li key={choice.id}>
            <Label className="min-h-8 cursor-pointer gap-2 rounded-md px-2 py-1 hover:bg-accent pointer-coarse:min-h-11">
              <Checkbox
                checked={draft.some((item) => item.id === choice.id)}
                onCheckedChange={(on) => toggle(choice, on)}
              />
              <span className="break-words">{choice.displayName}</span>
              <span className="ml-auto text-xs text-muted-foreground">{choice.code}</span>
            </Label>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span>{t("page", { page, total: Math.max(totalPages, 1) })}</span>
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
                aria-disabled={page <= 1}
                tabIndex={page <= 1 ? -1 : undefined}
                className={page <= 1 ? "pointer-events-none opacity-50" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  if (page > 1) {
                    setPage(page - 1);
                  }
                }}
              />
            </PaginationItem>
            <PaginationItem>
              <PaginationNext
                href="#"
                aria-disabled={page >= totalPages}
                tabIndex={page >= totalPages ? -1 : undefined}
                className={page >= totalPages ? "pointer-events-none opacity-50" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  if (page < totalPages) {
                    setPage(page + 1);
                  }
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
      <DialogFooter className="items-center sm:justify-between">
        <p className="text-sm" aria-live="polite">
          {t("count", { count: draft.length })}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={() => onDone(draft)}>
            {t("done")}
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}
