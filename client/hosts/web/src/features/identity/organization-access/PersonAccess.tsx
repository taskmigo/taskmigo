"use client";

import { defineUIResource } from "#/internal/shared/ui-access/define.ts";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import type { AccessInherited, AccessReference } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { routes } from "#/routes.ts";
import { useAccessPlace } from "../access-resource/access-place.ts";
import type { RenderTitle } from "../access-resource/AccessResourceParts.tsx";
import { AccessList } from "../AccessList.tsx";
import { AssignmentPicker, type Choice } from "../AssignmentPicker.tsx";
import { ConfirmPersonChanges } from "../ConfirmPersonChanges.tsx";
import { PersonAvatar } from "../PersonParts.tsx";
import { PersonSection } from "../PersonSection.tsx";

const accessCard = defineUIResource({
  id: "organization-people.detail.access",
  label: "Access of a person in an organization",
  context: "organization",
});

const kinds = ["groups", "roles"] as const;
type Kind = (typeof kinds)[number];

interface Access {
  username: string | undefined;
  displayName: string | undefined;
  assigned: Record<Kind, AccessReference[]>;
  inherited: Record<Kind, AccessInherited[]>;
}

/** Reads what a person has in the Organization, with their name where the viewer may know it. */
function usePersonAccess(id: string) {
  const sdk = useSDK();
  const { organizationId = "" } = useAccessPlace();

  return useQuery({
    queryKey: ["grants", id],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }): Promise<Access> => {
      const accessScope = { organizationId };

      const [held, holders] = await Promise.all([
        sdk.grants.get({ userId: id, accessScope }, { signal }),
        sdk.grants.list({ userId: id, page: 1, pageSize: 1, accessScope }, { signal }),
      ]);

      const { groups, roles } = unwrapSdkResult(held).data;
      // The list only supplies the name, so a viewer who may read grants but not list them still gets the page.
      const [holder] = holders.ok || holders.status !== 403 ? unwrapSdkResult(holders).data : [];
      // Somebody without anything here is known only to those who can open the person.
      const person = holder ? undefined : await sdk.users.get({ id }, { signal });
      const { username, displayName } = holder ?? (person?.ok ? person.value.data : {});

      return {
        username: username ?? undefined,
        displayName: displayName ?? username ?? undefined,
        assigned: { groups: groups.assigned, roles: roles.assigned },
        inherited: { groups: groups.inherited, roles: roles.inherited },
      };
    },
  });
}

const sameIds = (left: readonly Choice[], right: readonly Choice[]) =>
  left.length === right.length && left.every((item) => right.some((other) => other.id === item.id));

const missingIn = (items: readonly Choice[], others: readonly Choice[]) =>
  items.filter((item) => others.every((other) => other.id !== item.id));

const failures = new Map([
  [400, "saveInvalid"],
  [403, "saveRefused"],
  [404, "saveUnavailable"],
] as const);

function Editor({ id, access, own }: { id: string; access: Access; own: boolean }) {
  const t = useTranslations("organizationAccess");
  const sdk = useSDK();
  const client = useQueryClient();
  const router = useRouter();
  const errorText = useErrorText();
  const recoverSession = useSessionRecovery();
  const { release } = useUnsavedChanges();
  const { open } = useDialogs();
  const { organizationId = "", readOnly } = useAccessPlace();
  const list = useWorkPath()(routes.organizationPeople);
  // What the page opened with, so a refetch in the background never changes what counts as an edit.
  const [original] = useState<Record<Kind, readonly Choice[]>>(access.assigned);
  const [assigned, setAssigned] = useState(original);
  const changed = kinds.some((kind) => !sameIds(original[kind], assigned[kind]));
  const mayChange = useShown(changeActions.changeAccess);
  const shown = useShown(accessCard);
  const locked = own || readOnly || !mayChange || !shown;
  const name = access.displayName ?? t("unnamed");
  useWarnBeforeLeaving(() => changed);

  const update = useMutation({
    mutationFn: async () =>
      unwrapSdkResult(
        await sdk.grants.update({
          userId: id,
          accessScope: { organizationId },
          ...(!sameIds(original.groups, assigned.groups) && { groupIds: assigned.groups.map((group) => group.id) }),
          ...(!sameIds(original.roles, assigned.roles) && { roleIds: assigned.roles.map((role) => role.id) }),
        }),
      ),
    onSuccess: async () => client.invalidateQueries({ queryKey: ["grants"] }),
  });

  const pending = update.isPending || update.isSuccess;
  const retained = new Set(kinds.flatMap((kind) => assigned[kind].map((item) => item.id)));

  function change(kind: Kind, next: readonly Choice[]) {
    update.reset();
    setAssigned((current) => ({ ...current, [kind]: next }));
  }

  async function pick(kind: Kind) {
    const picked = await open(AssignmentPicker, {
      kind,
      description: t(kind === "groups" ? "pickGroups" : "pickRoles"),
      selected: assigned[kind],
    });

    if (picked) {
      change(kind, picked);
    }
  }

  function save() {
    if (!changed) {
      router.push(list);

      return;
    }

    void open(ConfirmPersonChanges, {
      name,
      profile: [],
      access: kinds.map((kind) => ({
        title: t(kind),
        removed: missingIn(original[kind], assigned[kind]),
        added: missingIn(assigned[kind], original[kind]),
      })),
      lost: kinds
        .flatMap((kind) => access.inherited[kind])
        .filter((item) => !retained.has(item.id) && !item.via.some((source) => retained.has(source.id))),
      onConfirm: async () => {
        try {
          await update.mutateAsync(undefined, {
            // Skipped when the user has left meanwhile.
            onSuccess: () => {
              release();
              router.push(list);
            },
          });
        } catch (error) {
          recoverSession(error);
        }
      },
    });
  }

  const { error } = update;
  const status = error instanceof SdkRequestError ? error.status : undefined;

  return (
    <section aria-label={t("editTitle", { name })} className="min-w-0 space-y-6">
      <header className="flex flex-wrap items-center gap-4 sm:gap-5">
        <PersonAvatar person={{ displayName: name }} className="size-16 text-xl" />
        <div className="min-w-48 flex-1">
          <h1 className="text-3xl font-bold tracking-tight break-words">{t("editTitle", { name })}</h1>
          <p className="mt-1 font-mono text-sm break-words text-muted-foreground">{access.username}</p>
        </div>
        {!locked && (
          <div className="flex w-full gap-2 sm:w-auto">
            <Link href={list} data-discards-changes className={formLinkVariants("outline") + " flex-1 sm:flex-none"}>
              {t("cancel")}
            </Link>
            <Button type="button" className="flex-1 sm:flex-none" disabled={pending} onClick={save}>
              {t("save")}
            </Button>
          </div>
        )}
      </header>
      {error && status !== 401 && (
        <Alert variant="destructive">
          <AlertTitle>{errorText(error, t(failures.get(status as 400) ?? "saveFailed"))}</AlertTitle>
        </Alert>
      )}
      {own && (
        <Alert>
          <AlertTitle>{t("own")}</AlertTitle>
        </Alert>
      )}
      {shown && (
        <PersonSection id="person-access" title={t("title")}>
          <p className="mb-4 text-sm text-muted-foreground">{t(changed && retained.size === 0 ? "none" : "note")}</p>
          <AccessList
            retained={locked ? undefined : retained}
            disabled={pending}
            sides={kinds.map((kind) => ({
              kind: kind === "groups" ? "group" : "role",
              assigned: assigned[kind],
              inherited: access.inherited[kind],
              edit: locked
                ? undefined
                : {
                    original: original[kind],
                    addLabel: t(kind === "groups" ? "addGroups" : "addRoles"),
                    onChange: (next) => change(kind, next),
                    onAdd: () => void pick(kind),
                  },
            }))}
          />
        </PersonSection>
      )}
    </section>
  );
}

/** What one person has in the Organization. Nobody changes their own access. */
export function PersonAccess({
  id,
  userId,
  renderTitle,
}: {
  id: string;
  /** The signed-in User. */
  userId: string | undefined;
  renderTitle?: RenderTitle;
}): ReactNode {
  const t = useTranslations("organizationAccess");
  const errorText = useErrorText();
  const query = usePersonAccess(id);

  if (query.isPending) {
    return (
      <>
        {renderTitle?.({ loading: true })}
        <div role="status" aria-label={t("loading")} className="space-y-4">
          <Skeleton aria-hidden="true" className="h-16 w-64" />
          <Skeleton aria-hidden="true" className="h-64 w-full" />
        </div>
      </>
    );
  }

  if (query.isError) {
    const { error } = query;
    const unavailable = error instanceof SdkRequestError && [403, 404].includes(error.status);

    return (
      <>
        {renderTitle?.({ loading: false })}
        <Alert variant={unavailable ? "default" : "destructive"}>
          <AlertTitle>{unavailable ? t("unavailableTitle") : errorText(error, t("loadFailed"))}</AlertTitle>
          <AlertDescription>
            {unavailable ? (
              t("unavailableDescription")
            ) : (
              <Button variant="outline" onClick={() => void query.refetch()}>
                {t("retry")}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      </>
    );
  }

  return (
    <>
      {renderTitle?.({ title: query.data.displayName, loading: false })}
      <Editor id={id} access={query.data} own={id === userId} />
    </>
  );
}
