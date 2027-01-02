"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { ManagingOrganization } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { useDialogs, type DialogControl } from "@taskmigo/ui/Dialogs";
import { Label } from "@taskmigo/ui/Label";
import { SearchSelect } from "@taskmigo/ui/SearchSelect";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useManagingOrganizations } from "./managing-organizations.ts";
import { PersonSection } from "./PersonSection.tsx";

const instance = "instance";

const reasons = new Map<number, "notAllowed" | "refused">([
  [403, "notAllowed"],
  [404, "notAllowed"],
  [422, "refused"],
]);

interface Managed {
  id: string;
  name: string;
  managingOrganization: ManagingOrganization | undefined;
  /** Whether the viewer may be offered a change for this account at all. */
  changeable: boolean;
}

export function ManagedBy({ id, name, managingOrganization, changeable }: Managed) {
  const t = useTranslations("people.managedBy");
  const client = useQueryClient();
  const maySet = useShown(changeActions.setManagingOrganization);
  const { open } = useDialogs();

  async function change() {
    await open(ManagedByDialog, { id, name, opened: managingOrganization });
    // Also after cancelling: a refused save may have shown a newer value than the page has.
    await client.invalidateQueries({ queryKey: ["users", id], exact: true });
  }

  return (
    <PersonSection id="person-managed-by" title={t("title")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-w-0 flex-wrap items-center gap-2 text-base font-medium">
          <span className="break-words">{managingOrganization?.name ?? t("instance")}</span>
          {managingOrganization?.archived && <Badge variant="secondary">{t("archived")}</Badge>}
        </p>
        {changeable && maySet && (
          <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => void change()}>
            <Pencil />
            {t("change")}
          </Button>
        )}
      </div>
    </PersonSection>
  );
}

function ManagedByDialog({
  id,
  name,
  opened,
  dialog,
}: {
  id: string;
  name: string;
  opened: ManagingOrganization | undefined;
  dialog: DialogControl<true>;
}) {
  const t = useTranslations("people.managedBy");
  const sdk = useSDK();
  const errorText = useErrorText();
  const organizations = useManagingOrganizations();
  const fieldId = useId();
  /** The value that the server is expected to have, which changes when a save finds another one. */
  const [current, setCurrent] = useState(opened);
  const [chosen, setChosen] = useState(opened?.id ?? instance);
  const [stale, setStale] = useState(false);

  const options = [
    { value: instance, label: t("instance") },
    ...(organizations.data ?? [])
      .filter((organization) => organization.status === "ACTIVE")
      .map((organization) => ({ value: organization.id, label: organization.name })),
  ];

  const chosenName = options.find((option) => option.value === chosen)?.label ?? current?.name;
  const unchanged = chosen === (current?.id ?? instance);

  function save() {
    setStale(false);

    void dialog.run(async () => {
      const result = await sdk.users.setManagingOrganization({
        id,
        // oxlint-disable-next-line unicorn/no-null -- The API names the Instance with null.
        organizationId: chosen === instance ? null : chosen,
        // oxlint-disable-next-line unicorn/no-null -- The API names the Instance with null.
        expectedOrganizationId: current?.id ?? null,
      });

      if (!result.ok && result.status === 409) {
        const person = unwrapSdkResult(await sdk.users.get({ id })).data;
        setCurrent(person.managingOrganization ?? undefined);
        setStale(true);

        return;
      }

      unwrapSdkResult(result);
      dialog.close(true);
    });
  }

  const status = dialog.error instanceof SdkRequestError ? dialog.error.status : undefined;
  const reason = status === undefined ? "failed" : (reasons.get(status) ?? "failed");
  const failure = dialog.error ? errorText(dialog.error, t(reason)) : undefined;

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("dialogTitle", { name })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <div className="grid min-w-0 gap-2">
          <p className="text-sm text-muted-foreground">{t("current", { name: current?.name ?? t("instance") })}</p>
          <Label htmlFor={fieldId}>{t("label")}</Label>
          <SearchSelect
            id={fieldId}
            value={chosen}
            options={options}
            matches={({ label }, search) => label.toLowerCase().includes(search.toLowerCase())}
            searchLabel={t("search")}
            disabled={dialog.pending}
            {...(organizations.isPending && { notice: t("loading") })}
            onValueChange={(next) => {
              dialog.clearError();
              setChosen(next);
            }}
          >
            {chosenName}
          </SearchSelect>
        </div>
        {organizations.isError && (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              {t("loadFailed")}
              <Button type="button" variant="outline" onClick={() => void organizations.refetch()}>
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>{t("effect")}</li>
          <li>{t("unchanged")}</li>
          {!unchanged && chosen !== instance && <li>{t("listedBy", { name: chosenName ?? "" })}</li>}
          {!unchanged && current && <li>{t("keptBy", { name: current.name })}</li>}
        </ul>
        {(stale || failure) && (
          <Alert variant="destructive">
            <AlertDescription>{stale ? t("stale") : failure}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
            {t("cancel")}
          </Button>
          <Button type="button" disabled={dialog.pending || unchanged} onClick={save}>
            {dialog.pending ? t("saving") : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
