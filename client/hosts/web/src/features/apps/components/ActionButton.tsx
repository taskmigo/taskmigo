"use client";

import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants } from "@taskmigo/ui/Form";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { DataSource } from "../definition.ts";
import { Icon, type IconName } from "../icons.ts";
import { callOperation } from "../operations.ts";
import { BulkActionDialog, type BulkActionContent } from "./BulkActionDialog.tsx";
import { useSelection } from "./Selection.tsx";

/** Shows its content once the data can be read, so that a button does not lead to a refusal. */
export function WhenReadable({ source: { operation, input }, children }: { source: DataSource; children: ReactNode }) {
  const sdk = useSDK();

  const query = useQuery({
    queryKey: ["apps", operation, "readable", input],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      await callOperation(sdk, operation, input, signal);

      return true;
    },
  });

  return query.isSuccess && children;
}

/** A button that opens another page. */
export function LinkButton({
  label,
  icon,
  href,
  primary,
}: {
  label: string;
  icon: IconName | undefined;
  href: string;
  primary: boolean;
}) {
  return (
    <Link href={href} className={formLinkVariants(primary ? undefined : "outline")}>
      {icon && <Icon name={icon} />}
      {label}
    </Link>
  );
}

/** A button that runs an action on the selected rows of the page. It keeps its size, so selecting moves nothing. */
export function SelectionButton({ label, action }: { label: string; action: BulkActionContent }) {
  const { rows, change } = useSelection();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={
          "h-9 min-h-9 gap-2 px-3 text-sm pointer-coarse:min-h-11" +
          (rows.size > 0 ? " border-destructive text-destructive hover:bg-destructive/10" : "")
        }
        disabled={rows.size === 0}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <BulkActionDialog
        action={action}
        open={open}
        rows={[...rows.values()]}
        onOpenChange={setOpen}
        onSettled={(failedIds) => {
          const failed = new Set(failedIds);
          change((current) => new Map([...current].filter(([id]) => failed.has(id))));
        }}
      />
    </>
  );
}
