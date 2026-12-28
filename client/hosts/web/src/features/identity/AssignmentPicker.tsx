"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SdkClient } from "@taskmigo/sdk";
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
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { EffectBadge } from "#/features/shared/access/EffectBadge.tsx";
import type { AccessEntry } from "./AccessList.tsx";

export type Choice = AccessEntry;
export type AssignmentKind = "groups" | "roles" | "statements";
/** People can be picked too, but nothing can have them assigned. */
type PickerKind = AssignmentKind | "people";

const pageSize = 10;

type Item = {
  id?: string | null | undefined;
  code?: string | null | undefined;
  username?: string | null | undefined;
  displayName?: string | null | undefined;
  description?: string | null | undefined;
  effect?: string | null | undefined;
  children?: readonly Item[] | null | undefined;
};

/** A Statement has no display name: its code names it, and its description and effect tell what it does. */
function toChoice({ id, username, code = username, displayName, description, effect }: Item): Choice | undefined {
  if (!id) {
    return;
  }

  return effect
    ? { id, code: code ?? "", displayName: code ?? id, description, effect }
    : { id, code: code ?? "", displayName: displayName ?? code ?? id };
}

async function search(sdk: SdkClient, kind: PickerKind, page: number, text: string, signal: AbortSignal) {
  const term = text.trim();

  if (kind !== "people") {
    return unwrapSdkResult(await sdk[kind].list({ page, pageSize, ...(term && { search: term }) }, { signal }));
  }

  const names = ["username", "firstName", "lastName"].map(
    (field) => `contains(object.${field}, ${JSON.stringify(term)})`,
  );

  const expression = `object.status == "ACTIVE"${term && ` && (${names.join(" || ")})`}`;

  return unwrapSdkResult(await sdk.users.list({ page, pageSize, expression }, { signal }));
}

/** Whether the item is the given Group or Role, or contains it at any depth. */
function reaches(item: Item, id: string): boolean {
  return item.id === id || (item.children ?? []).some((child) => reaches(child, id));
}

function ChoiceText({ choice }: { choice: Choice }) {
  if (!choice.effect) {
    return (
      <>
        <span className="break-words">{choice.displayName}</span>
        <span className="ml-auto text-xs text-muted-foreground">{choice.code}</span>
      </>
    );
  }

  return (
    <>
      <span className="min-w-0 flex-1 py-0.5">
        <span className="block break-all">{choice.displayName}</span>
        {choice.description && (
          <span className="line-clamp-2 text-xs font-normal text-muted-foreground">{choice.description}</span>
        )}
      </span>
      <EffectBadge effect={choice.effect} />
    </>
  );
}

/** Picks Groups, Roles, Statements or active people. The draft survives searching and paging and is only returned on Done. */
export function AssignmentPicker({
  kind,
  selected,
  description,
  excludeId,
  fixed = [],
  single = false,
  dialog,
}: {
  kind: PickerKind;
  selected: readonly Choice[];
  /** Replaces the default copy, which speaks of a new person. */
  description?: string | undefined;
  /** The Group or Role being edited. It is not offered, and neither is one that contains it, as that would be a loop. */
  excludeId?: string | undefined;
  /** Assigned whatever is chosen, so shown as chosen and not to be unchecked. */
  fixed?: readonly Choice[] | undefined;
  /** Keeps only the last one chosen. */
  single?: boolean;
  dialog: DialogControl<Choice[]>;
}) {
  const t = useTranslations("people.picker");
  const sdk = useSDK();
  const errorText = useErrorText();
  const [draft, setDraft] = useState<Choice[]>([...selected]);
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const chosen = [...fixed.filter((choice) => !draft.some((item) => item.id === choice.id)), ...draft];

  const query = useQuery({
    queryKey: ["assignable", kind, text, page],
    gcTime: 0,
    queryFn: async ({ signal }) => search(sdk, kind, page, text, signal),
  });

  const items = (query.data?.data ?? []).flatMap((item) => {
    const choice = toChoice(item);

    return choice ? [{ choice, loops: excludeId !== undefined && reaches(item, excludeId) }] : [];
  });

  const totalPages = query.data?.meta.pagination?.offset?.totalPages ?? 1;

  function toggle(choice: Choice, on: boolean) {
    setDraft((current) =>
      on
        ? [...current.filter((item) => !single && item.id !== choice.id), choice]
        : current.filter((item) => item.id !== choice.id),
    );
  }

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-3 overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(`${kind}.title`)}</DialogTitle>
          <DialogDescription>{description ?? t(`${kind}.description`)}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-1" aria-label={t(`${kind}.selected`)}>
          {chosen.map((choice) => (
            <Badge key={choice.id} variant="secondary">
              {choice.displayName}
            </Badge>
          ))}
        </div>
        <FormInput
          aria-label={t(`${kind}.search`)}
          placeholder={t(kind === "people" ? "searchPeople" : "searchPlaceholder")}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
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
          {items.map(({ choice, loops }) => (
            <li key={choice.id}>
              <Label className="min-h-8 cursor-pointer gap-2 rounded-md px-2 py-1 hover:bg-accent pointer-coarse:min-h-11">
                <Checkbox
                  checked={chosen.some((item) => item.id === choice.id)}
                  disabled={loops || fixed.some((item) => item.id === choice.id)}
                  onCheckedChange={(on) => toggle(choice, on)}
                />
                <ChoiceText choice={loops ? { ...choice, code: t("loop") } : choice} />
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
            {t("count", { count: chosen.length })}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => dialog.close()}>
              {t("cancel")}
            </Button>
            <Button type="button" onClick={() => dialog.close(draft)}>
              {t("done")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
