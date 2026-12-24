"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { AlertDialogTrigger } from "@taskmigo/ui/AlertDialog";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants } from "@taskmigo/ui/Form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { isMet, type Condition } from "../conditions.ts";
import { addressOf, type CallAction, type DataSource } from "../definition.ts";
import { Icon, type IconName } from "../icons.ts";
import { callOperation, readRows, type AppRecord } from "../operations.ts";
import { BulkActionDialog, type BulkActionContent } from "./BulkActionDialog.tsx";
import { ConfirmDialog } from "./ConfirmDialog.tsx";
import { useSelection } from "./Selection.tsx";
import { useViews } from "./Views.tsx";

/**
 * Shows its content once the data can be read, so that a button does not lead to a refusal. With conditions, one row of
 * the data must also meet all of them.
 */
export function WhenReadable({
  source: { operation, input },
  having,
  children,
}: {
  source: DataSource;
  having: readonly Condition[];
  children: ReactNode;
}) {
  const sdk = useSDK();
  const listed = having.length > 0;

  const query = useQuery({
    queryKey: ["apps", operation, listed ? "rows" : "readable", input],
    gcTime: 0,
    ...(!listed && { retry: false }),
    queryFn: async ({ signal }): Promise<readonly AppRecord[]> => {
      if (listed) {
        const { rows } = await readRows(sdk, { operation, input }, signal);

        return rows;
      }
      await callOperation(sdk, operation, input, signal);

      return [];
    },
  });

  const met = !listed || !!query.data?.some((row) => having.every((rule) => isMet(rule, row)));

  return query.isSuccess && met && children;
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

/** A button that shows another view of the page. */
export function ViewButton({
  label,
  icon,
  view,
  primary,
}: {
  label: string;
  icon: IconName | undefined;
  view: string;
  primary: boolean;
}) {
  const { show } = useViews();

  return (
    <Button type="button" variant={primary ? "default" : "outline"} onClick={() => show(view)}>
      {icon && <Icon name={icon} />}
      {label}
    </Button>
  );
}

/** A button that calls an operation once the user confirms. */
export function ConfirmButton({
  label,
  icon,
  destructive,
  failed,
  action,
  pages,
}: {
  label: string;
  icon: IconName | undefined;
  destructive: boolean;
  failed: string | undefined;
  action: CallAction;
  pages: Readonly<Record<string, string>>;
}) {
  const sdk = useSDK();
  const router = useRouter();
  const client = useQueryClient();
  const recoverSession = useSessionRecovery();
  const { show } = useViews();
  const [open, setOpen] = useState(false);
  const { navigate, show: view } = action.onSuccess;

  const mutation = useMutation({
    mutationFn: async () => callOperation(sdk, action.call, action.input),
    onSuccess: async ({ data }) => {
      setOpen(false);
      if (navigate) {
        router.push(addressOf(navigate, pages, { result: data }));
      } else if (view !== undefined) {
        show(view);
      }
      await client.invalidateQueries({ refetchType: navigate ? "none" : "active" });
    },
    onError: (error) => {
      recoverSession(error);
    },
  });

  const status = mutation.error instanceof SdkRequestError ? mutation.error.status : 0;
  const reason = action.onError[String(status)] ?? action.onError["default"];

  return (
    action.confirm && (
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          mutation.reset();
        }}
        texts={action.confirm}
        pending={mutation.isPending}
        failure={mutation.isError ? { title: failed ?? reason ?? label, description: failed && reason } : undefined}
        onConfirm={() => mutation.mutate()}
        trigger={
          <AlertDialogTrigger
            render={
              <Button
                variant={destructive ? "destructive-outline" : "outline"}
                className="max-sm:w-full"
                disabled={mutation.isPending}
              />
            }
          >
            {icon && <Icon name={icon} />}
            {label}
          </AlertDialogTrigger>
        }
      />
    )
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
