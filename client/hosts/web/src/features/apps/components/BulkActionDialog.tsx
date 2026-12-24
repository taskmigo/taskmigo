"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@taskmigo/ui/AlertDialog";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { runForEach } from "../bulk-action.ts";
import { callOperation, type AppRecord } from "../operations.ts";
import { resolveReferences } from "../references.ts";
import type { Template } from "../text.ts";

export interface BulkActionContent {
  call: string;
  input: Readonly<Record<string, unknown>>;
  confirm: {
    title: Template;
    description: string;
    list: string;
    submitLabel: string;
    submittingLabel: string;
  };
  report: {
    done: string;
    partial: string;
    summary: Template;
    list: string;
    /** Why one row failed, by HTTP status. */
    reasons: Readonly<Record<string, string>>;
  };
}

export interface SelectedRow {
  id: string;
  name: string;
  row: AppRecord;
}

/** Confirms an action on the selected rows, runs it for each of them, and reports which ones failed. */
export function BulkActionDialog({
  action: { call, input, confirm, report: texts },
  open,
  rows,
  onOpenChange,
  onSettled,
}: {
  action: BulkActionContent;
  open: boolean;
  rows: readonly SelectedRow[];
  onOpenChange: (open: boolean) => void;
  /** Called after every attempt with the ids that failed. */
  onSettled: (failedIds: string[]) => void;
}) {
  const t = useTranslations("components.bulkAction");
  const sdk = useSDK();
  const client = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (selected: readonly SelectedRow[]) => {
      const byId = new Map(selected.map((item) => [item.id, item.row]));

      return runForEach([...byId.keys()], async (id) => {
        try {
          await callOperation(sdk, call, resolveReferences(input, { row: byId.get(id) }) as Record<string, unknown>);

          return { ok: true };
        } catch (error) {
          return error instanceof SdkRequestError ? { ok: false, status: error.status } : { ok: false };
        }
      });
    },
    onSettled: () => client.invalidateQueries(),
  });

  const running = mutation.isPending;
  const report = mutation.data;
  // Keep the names visible after a refetch removed rows.
  const [snapshot, setSnapshot] = useState<readonly SelectedRow[]>([]);
  const names = new Map(snapshot.map((item) => [item.id, item.name]));

  function close(next: boolean) {
    if (running) {
      return;
    }
    if (!next) {
      mutation.reset();
    }
    onOpenChange(next);
  }

  async function run() {
    setSnapshot(rows);
    const result = await mutation.mutateAsync(rows);
    onSettled(result.failed.map((failure) => failure.id));
  }

  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent>
        {report ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{report.failed.length === 0 ? texts.done : texts.partial}</AlertDialogTitle>
              <AlertDialogDescription>
                {texts.summary({ done: report.done.length, failed: report.failed.length })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {report.failed.length > 0 && (
              <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm" aria-label={texts.list}>
                {report.failed.map(({ id, status }) => (
                  <li key={id}>
                    {names.get(id)}:{" "}
                    {status === undefined
                      ? t("incomplete")
                      : (texts.reasons[String(status)] ?? texts.reasons["default"])}
                  </li>
                ))}
              </ul>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>{t("close")}</AlertDialogCancel>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm.title({ count: rows.length })}</AlertDialogTitle>
              <AlertDialogDescription>{confirm.description}</AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm" aria-label={confirm.list}>
              {rows.map((item) => (
                <li key={item.id}>{item.name}</li>
              ))}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={running}>{t("cancel")}</AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={running || rows.length === 0}
                onClick={() => void run()}
              >
                {running ? confirm.submittingLabel : confirm.submitLabel}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
