"use client";

import { useTranslations } from "next-intl";
import { Fragment, useState, type MouseEvent } from "react";
import type { SdkClient } from "@taskmigo/sdk";
import { useSDK } from "@taskmigo/sdk-react";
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
import { Label } from "@taskmigo/ui/Label";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { SearchDialog } from "#/features/shared/search/SearchDialog.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useSearchQuery } from "#/internal/shared/resources/use-search-query.ts";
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

async function search(sdk: SdkClient, kind: PickerKind, page: number, term: string, signal: AbortSignal) {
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

/** A code that breaks after its separators, and inside a word only when the word alone is too long. */
function Code({ children }: { children: string }) {
  return children.split(/(?<=[_.:/-])/).map((part, index) => (
    // The parts of a code never change their order.
    // eslint-disable-next-line react/no-array-index-key
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}

function ChoiceText({ choice }: { choice: Choice }) {
  if (!choice.effect) {
    return (
      <>
        <span className="min-w-0 leading-snug wrap-anywhere">{choice.displayName}</span>
        <span className="ml-auto max-w-1/2 text-right text-xs leading-snug wrap-anywhere text-muted-foreground">
          <Code>{choice.code}</Code>
        </span>
      </>
    );
  }

  return (
    <>
      <span className="min-w-0 flex-1 py-0.5">
        <span className="block leading-snug wrap-anywhere">
          <Code>{choice.displayName}</Code>
        </span>
        {choice.description && (
          <span className="line-clamp-2 text-xs leading-snug font-normal text-muted-foreground">
            {choice.description}
          </span>
        )}
      </span>
      <EffectBadge effect={choice.effect} />
    </>
  );
}

function Pages({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
  const link = (target: number) => {
    const disabled = target < 1 || target > total;

    return {
      href: "#",
      "aria-disabled": disabled,
      tabIndex: disabled ? -1 : undefined,
      className: disabled ? "pointer-events-none opacity-50" : undefined,
      onClick: (event: MouseEvent) => {
        event.preventDefault();
        if (!disabled) {
          onChange(target);
        }
      },
    };
  };

  return (
    <Pagination className="mx-0 w-auto">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious {...link(page - 1)} />
        </PaginationItem>
        <PaginationItem>
          <PaginationNext {...link(page + 1)} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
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

  const { data, outdated, searching, error, retry } = useSearchQuery({
    queryKey: ["picker", kind],
    search: text,
    page,
    active: dialog.root.open,
    read: async (term, signal) => search(sdk, kind, page, term, signal),
  });

  const items = (data?.data ?? []).flatMap((item) => {
    const choice = toChoice(item);

    return choice ? [{ choice, loops: excludeId !== undefined && reaches(item, excludeId) }] : [];
  });

  // The number of pages of an earlier text says nothing about the current one.
  const totalPages = data && !outdated ? Math.max(data.meta.pagination?.offset?.totalPages ?? 1, 1) : undefined;

  // Others can delete what the last page held while it is open.
  if (!searching && totalPages !== undefined && page > totalPages) {
    setPage(totalPages);
  }

  function toggle(choice: Choice, on: boolean) {
    setDraft((current) =>
      on
        ? [...current.filter((item) => !single && item.id !== choice.id), choice]
        : current.filter((item) => item.id !== choice.id),
    );
  }

  return (
    <SearchDialog
      dialog={dialog}
      title={t(`${kind}.title`)}
      description={description ?? t(`${kind}.description`)}
      label={t(`${kind}.search`)}
      placeholder={t(kind === "people" ? "searchPeople" : "searchPlaceholder")}
      search={text}
      onSearch={(next) => {
        setText(next);
        setPage(1);
      }}
      searching={searching}
      error={errorText(error)}
      retry={retry}
      none={items.length === 0 ? t(`${kind}.none`) : undefined}
      summary={totalPages !== undefined && totalPages > 1 ? t("page", { page, total: totalPages }) : undefined}
      pages={
        // After a failure the number of pages is not known, and the only way is back.
        (totalPages ?? 0) > 1 || (error && page > 1) ? (
          <Pages page={page} total={totalPages ?? page} onChange={setPage} />
        ) : undefined
      }
      selection={
        chosen.length > 0 && (
          <div role="group" className="mt-4 flex flex-wrap gap-1 border-t pt-4" aria-label={t(`${kind}.selected`)}>
            {chosen.map((choice) => (
              <Badge
                key={choice.id}
                variant="secondary"
                className="h-auto min-h-5 max-w-full wrap-anywhere whitespace-normal"
              >
                <span>
                  <Code>{choice.displayName}</Code>
                </span>
              </Badge>
            ))}
          </div>
        )
      }
      footer={
        <>
          <p className="self-center text-sm md:mr-auto" aria-live="polite">
            {t("count", { count: chosen.length })}
          </p>
          <Button type="button" variant="outline" onClick={() => dialog.close()}>
            {t("cancel")}
          </Button>
          <Button type="button" onClick={() => dialog.close(draft)}>
            {t("done")}
          </Button>
        </>
      }
    >
      <ul>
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
    </SearchDialog>
  );
}
