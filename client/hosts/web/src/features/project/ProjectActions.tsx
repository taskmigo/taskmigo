"use client";

import type { Project } from "@taskmigo/protocol";
import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { projectFailure } from "./project-failure.ts";
import { useChangeProject } from "./project-queries.ts";
import { ProjectHistory } from "./ProjectHistory.tsx";
import { ProjectOrganizations } from "./ProjectOrganizations.tsx";
import { RenameProject } from "./RenameProject.tsx";

/** Everything a manager can do with one Project. */
export function ProjectActions({
  project,
  address,
  readOnly,
  onLeft,
}: {
  project: Project;
  /** Where its pages are; missing for a User without access in it, because managing a Project gives none. */
  address: string | undefined;
  /** The Organization is archived, so its Projects cannot be changed. */
  readOnly: boolean;
  /** Told the name of the Project after the Organization left it. */
  onLeft: (name: string) => void;
}) {
  const t = useTranslations("projects");
  const [menu, setMenu] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { open, confirm } = useDialogs();
  const errorText = useErrorText();
  const canRenameAny = useShown(changeActions.renameProject);
  const canArchive = useShown(changeActions.archiveProject);
  const canRestore = useShown(changeActions.restoreProject);
  const canSeeHistory = useShown(changeActions.projectHistory);
  const showOrganizations = useShown(changeActions.projectOrganizations);
  const { id, name, organizationId } = project;
  // A contributor manages none of the Project.
  const owner = project.role === "OWNER";
  const showHistory = owner && canSeeHistory;
  const active = project.status === "ACTIVE";
  const target = { id, accessScope: { organizationId } };

  const archive = useChangeProject(async (sdk, _input: void) => unwrapSdkResult(await sdk.projects.archive(target)));
  const restore = useChangeProject(async (sdk, _input: void) => unwrapSdkResult(await sdk.projects.restore(target)));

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
        description: errorText(error, t(`failure.${projectFailure(error, action)}`)),
      }),
    });

  const item = "w-full justify-start";
  const canRename = owner && canRenameAny && active && !readOnly;
  const canChangeState = owner && !readOnly && (active ? canArchive : canRestore);

  // A menu without entries is not offered.
  if (!address && !canRename && !showOrganizations && !showHistory && !canChangeState) {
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
        {address && (
          <Link href={address} className={linkButtonVariants("ghost", item)}>
            {t("actions.open")}
          </Link>
        )}
        {canRename && (
          <Button variant="ghost" className={item} onClick={start(async () => open(RenameProject, { project }))}>
            {t("actions.rename")}
          </Button>
        )}
        {showOrganizations && (
          <Button
            variant="ghost"
            className={item}
            onClick={start(async () => open(ProjectOrganizations, { project, readOnly, onLeft }))}
          >
            {t("actions.organizations")}
          </Button>
        )}
        {showHistory && (
          <Button variant="ghost" className={item} onClick={start(async () => open(ProjectHistory, { project }))}>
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
