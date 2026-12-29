"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { DeleteDialog } from "./DeleteDialog.tsx";
import type { DeletionReport } from "./delete-each.ts";

/**
 * Delete on the page of one record, with the confirmation of its list. The list opens once the result of a deletion is
 * closed; a failed one keeps the page.
 *
 * Render it also while Delete is not `offered`: a dialog closes with the component that opened it, and a deletion can
 * take away the permission that offered it.
 */
export function DeleteFromPage({
  offered,
  copy,
  item,
  listPath,
  remove,
  onRefused,
}: {
  offered: boolean;
  copy: Parameters<typeof DeleteDialog>[0]["copy"];
  item: { id: string; displayName: string | undefined };
  listPath: string;
  remove: (ids: readonly string[]) => Promise<DeletionReport>;
  /** The server answered that the record may not be deleted, so it may have changed. */
  onRefused: () => void;
}) {
  const t = useTranslations(copy);
  const router = useRouter();
  const { open, isOpen } = useDialogs();
  const onPage = useRef(false);

  useEffect(() => {
    onPage.current = true;

    return () => {
      onPage.current = false;
    };
  }, []);

  async function deleteRecord() {
    let report: DeletionReport | undefined;

    await open(DeleteDialog, {
      copy,
      items: [item],
      remove: async (ids) => {
        report = await remove(ids);

        return report;
      },
      onSettled: () => {},
    });

    // Someone who left while the request was running stays where they went.
    if (!report || !onPage.current) {
      return;
    }
    if (report.failed.length === 0) {
      router.replace(listPath);
    } else if (report.failed.some(({ error }) => error instanceof SdkRequestError && error.status < 500)) {
      // A server that did not answer, or failed, could not be read either, which would replace the page.
      onRefused();
    }
  }

  if (!offered) {
    return;
  }

  return (
    <Button
      type="button"
      variant="destructive-outline"
      className="w-full sm:w-auto"
      disabled={isOpen}
      onClick={() => void deleteRecord()}
    >
      {t("delete")}
    </Button>
  );
}
