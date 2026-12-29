"use client";

import { Alert, AlertDescription } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { SearchInput } from "@taskmigo/ui/Form";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ResponsiveDialog } from "../ResponsiveDialog.tsx";

/** React calls a ref again when another one takes its place, so this scrolls when it is set and not on every render. */
const showStart = (content: HTMLElement | null) => content?.scrollTo({ top: 0 });

/** An error stands above the results, also when it comes from a choice at their end. */
const showError = (alert: HTMLElement | null) => alert?.scrollIntoView({ block: "nearest" });

/** A dialog that searches a list on the server. It keeps its size and place, and only the results scroll. */
export function SearchDialog({
  title,
  description,
  label,
  placeholder,
  search,
  onSearch,
  searching,
  error,
  retry,
  none,
  summary,
  pages,
  selection,
  footer,
  children,
  dialog,
}: {
  title: string;
  description: string;
  /** Names the search field. */
  label: string;
  placeholder: string;
  search: string;
  onSearch: (search: string) => void;
  /** While true, the results are those of an earlier search or page. */
  searching: boolean;
  error: string | undefined;
  /** Offered with the error. */
  retry?: (() => void) | undefined;
  /** Says that nothing was found, when that is the answer. */
  none: string | undefined;
  /** What part of the results is shown. */
  summary?: string | undefined;
  /** Moves to other pages. */
  pages?: ReactNode;
  /** Shown after the results, so that a choice never moves them. */
  selection?: ReactNode;
  footer?: ReactNode;
  /** The results. */
  children: ReactNode;
  dialog: Pick<DialogControl, "root">;
}) {
  const t = useTranslations("liveSearch");

  return (
    // #807: the dialog collapsed and grew with every answer.
    <ResponsiveDialog
      steady
      // Every answer is read from its start.
      contentRef={searching ? undefined : showStart}
      dialog={dialog}
      title={title}
      description={description}
      footer={footer}
      above={
        <SearchInput
          aria-label={label}
          placeholder={placeholder}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      }
      below={
        // The status stays there while it is empty, because only a change of its text is announced.
        <div
          className={`flex shrink-0 items-center justify-between gap-2 ${searching || summary || pages ? "min-h-13 border-t px-4 py-2 md:px-6 pointer-coarse:min-h-15" : ""}`}
        >
          <p role="status">{searching ? t("searching") : summary}</p>
          {pages}
        </div>
      }
    >
      {error && (
        <Alert ref={showError} variant="destructive" className="scroll-mt-4">
          <AlertDescription>
            <p>{error}</p>
            {retry && (
              <Button type="button" variant="outline" size="sm" className="mt-2" onClick={retry}>
                {t("retry")}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      <p role="status" className="text-muted-foreground">
        {!searching && !error && none}
      </p>
      <div inert={searching} className={`transition-opacity ${searching ? "opacity-50" : ""}`}>
        {children}
      </div>
      {selection}
    </ResponsiveDialog>
  );
}
