"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { defaultOrganizationId, type Organization } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { workPath } from "#/internal/runtime/organization/work-organization.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { routes } from "#/routes.ts";
import { MoveOrganization } from "./MoveOrganization.tsx";
import { organizationFailure } from "./organization-model.ts";
import { availableOrganizationsQuery, useChangeOrganization } from "./organization-queries.ts";
import { OrganizationHistory } from "./OrganizationHistory.tsx";
import { RenameOrganization } from "./RenameOrganization.tsx";

/** Everything a manager can do with one Organization. */
export function OrganizationActions({ organization }: { organization: Organization }) {
  const t = useTranslations("organizations");
  const [menu, setMenu] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { open, confirm } = useDialogs();
  const errorText = useErrorText();
  const canRenameAny = useShown(changeActions.renameOrganization);
  const canMoveAny = useShown(changeActions.moveOrganization);
  const canArchive = useShown(changeActions.archiveOrganization);
  const canRestore = useShown(changeActions.restoreOrganization);
  const showHistory = useShown(changeActions.organizationHistory);
  // Managing an Organization gives no access to its work.
  const { data: available } = useQuery(availableOrganizationsQuery(useSDK()));
  const { id, name } = organization;
  const active = organization.status === "ACTIVE";
  const isDefault = id === defaultOrganizationId;

  const archive = useChangeOrganization(async (sdk, _input: void) =>
    unwrapSdkResult(await sdk.organizations.archive({ id })),
  );

  const restore = useChangeOrganization(async (sdk, _input: void) =>
    unwrapSdkResult(await sdk.organizations.restore({ id })),
  );

  // The menu closes first, and the dialog gives the focus back to its button.
  const start = (action: () => Promise<unknown>) => () => {
    setMenu(false);
    trigger.current?.focus();
    void action();
  };

  const ask = async (action: "archive" | "restore") =>
    confirm({
      title: t(`${action}.title`, { name }),
      description: t(`${action}.description`),
      confirmLabel: t(`${action}.submit`),
      cancelLabel: t("cancel"),
      pendingLabel: t(`${action}.pending`),
      onConfirm: async () => (action === "archive" ? archive : restore).mutateAsync(),
      failure: (error) => ({
        title: t(`${action}.failed`),
        description: errorText(error, t(`failure.${organizationFailure(error, action, [], organization)}`)),
      }),
    });

  const item = "w-full justify-start";
  const canOpen = available?.some((other) => other.id === id) === true;
  const canRename = canRenameAny && active;
  const canMove = canMoveAny && active;
  const canChangeState = !isDefault && (active ? canArchive : canRestore);

  // A menu without entries is not offered.
  if (!canOpen && !canRename && !canMove && !showHistory && !canChangeState) {
    return;
  }

  return (
    <Popover open={menu} onOpenChange={setMenu}>
      <PopoverTrigger
        ref={trigger}
        aria-label={t("actions.menu", { name })}
        render={<Button variant="ghost" size="md" iconOnly />}
      >
        <MoreHorizontal />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-52 gap-1 p-2" aria-label={t("actions.menu", { name })}>
        {canOpen && (
          <Link
            href={workPath(routes.tickets, organization.key.toLowerCase())}
            className={linkButtonVariants("ghost", item)}
          >
            {t("actions.open")}
          </Link>
        )}
        {canRename && (
          <Button
            variant="ghost"
            className={item}
            onClick={start(async () => open(RenameOrganization, { organization }))}
          >
            {t("actions.rename")}
          </Button>
        )}
        {canMove && (
          <Button
            variant="ghost"
            className={item}
            onClick={start(async () => open(MoveOrganization, { organization }))}
          >
            {t("actions.move")}
          </Button>
        )}
        {showHistory && (
          <Button
            variant="ghost"
            className={item}
            onClick={start(async () => open(OrganizationHistory, { organization }))}
          >
            {t("actions.history")}
          </Button>
        )}
        {canChangeState && (
          <Button variant="ghost" className={item} onClick={start(async () => ask(active ? "archive" : "restore"))}>
            {t(active ? "actions.archive" : "actions.restore")}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
