"use client";

import { useQuery } from "@tanstack/react-query";
import { useForm, useSelector } from "@tanstack/react-form";
import type { userDetailEnvelope } from "@taskmigo/protocol";
import type { z } from "zod";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Fragment, useState, type ReactNode } from "react";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { personPath } from "#/routes.ts";
import { ConfirmPersonChanges } from "./ConfirmPersonChanges.tsx";
import { AccessList, changeCounts, type AccessSide } from "./AccessList.tsx";
import { AssignmentPicker, type AssignmentKind, type Choice } from "./AssignmentPicker.tsx";
import { updateBody } from "./person-update.ts";
import { useUpdatePerson } from "./people-queries.ts";
import { PersonField as Text } from "./PersonField.tsx";
import { PersonSection } from "./PersonSection.tsx";
import { PersonAvatar } from "./PersonParts.tsx";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

function toChoices(items: readonly { id: string; code: string; displayName: string }[] | undefined): Choice[] {
  return (items ?? []).map(({ id, code, displayName }) => ({ id, code, displayName }));
}

/** Edit a person: profile and direct assignments change; the username is fixed and inherited access is context. */
export function EditPerson({
  id,
  renderTitle,
}: {
  id: string;
  renderTitle?: (state: { title?: string | undefined; loading: boolean }) => ReactNode;
}) {
  const t = useTranslations("people.edit");
  const create = useTranslations("people.create");
  const detail = useTranslations("people.detail");
  const errorText = useErrorText();
  const sdk = useSDK();
  const router = useRouter();
  const [picking, setPicking] = useState<AssignmentKind>();

  const resource = useQuery({
    queryKey: ["users", id],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.get({ id }, { signal })),
  });

  if (resource.isPending) {
    return (
      <>
        {renderTitle?.({ loading: true })}
        <div role="status" aria-label={detail("loading")} className="space-y-4">
          <Skeleton aria-hidden="true" className="h-24 w-full" />
          <Skeleton aria-hidden="true" className="h-64 w-full" />
        </div>
      </>
    );
  }
  if (resource.isError) {
    const unavailable =
      resource.error instanceof SdkRequestError && (resource.error.status === 403 || resource.error.status === 404);

    return (
      <>
        {renderTitle?.({ loading: false })}
        <Alert variant={unavailable ? "default" : "destructive"}>
          <AlertTitle>
            {unavailable ? detail("unavailableTitle") : errorText(resource.error, detail("loadFailed"))}
          </AlertTitle>
          {unavailable && (
            <AlertDescription>{errorText(resource.error, detail("unavailableDescription"))}</AlertDescription>
          )}
        </Alert>
      </>
    );
  }

  const person = resource.data.data;

  return (
    <>
      {renderTitle?.({ title: person.displayName ?? person.username ?? undefined, loading: false })}
      <Editor
        person={person}
        picking={picking}
        setPicking={setPicking}
        done={() => router.push(personPath(id))}
        t={t}
        create={create}
        id={id}
      />
    </>
  );
}

type PersonData = z.infer<typeof userDetailEnvelope>["data"];

function Editor({
  person,
  picking,
  setPicking,
  done,
  t,
  create,
  id,
}: {
  person: PersonData;
  picking: AssignmentKind | undefined;
  setPicking: (kind: AssignmentKind | undefined) => void;
  done: () => void;
  t: ReturnType<typeof useTranslations<"people.edit">>;
  create: ReturnType<typeof useTranslations<"people.create">>;
  id: string;
}): ReactNode {
  const form = useForm({
    defaultValues: {
      firstName: person.firstName ?? "",
      lastName: person.lastName ?? "",
      email: person.emails?.[0] ?? "",
      groups: toChoices(person.groups?.assigned),
      roles: toChoices(person.roles?.assigned),
    },
    onSubmit: () => setConfirming(true),
  });

  const [confirming, setConfirming] = useState(false);
  const errorText = useErrorText();
  const [saveFailure, setSaveFailure] = useState<Error>();
  const update = useUpdatePerson(id);
  const values = useSelector(form.store, (state) => state.values);
  // Groups and Roles that stay assigned decide which inherited entries survive saving.
  const retained = new Set([...values.groups, ...values.roles].map((item) => item.id));
  const name = person.displayName ?? person.username ?? "";

  const side = (current: readonly Choice[], source: PersonData["groups"], kind: "groups" | "roles"): AccessSide => ({
    kind: kind === "groups" ? "group" : "role",
    assigned: current,
    inherited: source?.inherited ?? [],
    edit: {
      original: toChoices(source?.assigned),
      addLabel: create(kind === "groups" ? "addGroups" : "addRoles"),
      onChange: (next) => form.setFieldValue(kind, next),
      onAdd: () => setPicking(kind),
    },
  });

  const groups = side(values.groups, person.groups, "groups");
  const roles = side(values.roles, person.roles, "roles");

  const counts = [changeCounts(groups), changeCounts(roles)];
  const removed = counts.reduce((total, one) => total + one.removed, 0);
  const added = counts.reduce((total, one) => total + one.added, 0);
  const changeCount = removed + added;

  const fields = [
    { field: "firstName", label: create("firstName"), required: true },
    { field: "lastName", label: create("lastName"), required: true },
    { field: "email", label: create("email"), required: false },
  ] as const;

  const original = {
    firstName: person.firstName ?? "",
    lastName: person.lastName ?? "",
    email: person.emails?.[0] ?? "",
  };

  const profileChanges = fields
    .filter(({ field }) => values[field] !== original[field])
    .map(({ field, label }) => ({ label, from: original[field], to: values[field] }));

  const accessChanges = [
    { title: create("groups"), side: groups },
    { title: create("roles"), side: roles },
  ].map(({ title, side }) => ({
    title,
    removed: (side.edit?.original ?? []).filter((item) => !side.assigned.some((other) => other.id === item.id)),
    added: side.assigned.filter((item) => !side.edit?.original.some((other) => other.id === item.id)),
  }));

  const lostItems = [...(person.groups?.inherited ?? []), ...(person.roles?.inherited ?? [])].filter(
    (item) => !item.via.some((source) => retained.has(source.id)),
  );

  const nothingChanged = profileChanges.length === 0 && changeCount === 0;
  const { release } = useUnsavedChanges();
  useWarnBeforeLeaving(() => !nothingChanged);

  const save = () => {
    const changes = updateBody(
      {
        ...original,
        emails: person.emails ?? [],
        groups: groups.edit?.original ?? [],
        roles: roles.edit?.original ?? [],
      },
      values,
    );

    setSaveFailure(undefined);

    update.mutate(changes, {
      onSuccess: () => {
        release();
        done();
      },
      onError: (error) => {
        setConfirming(false);
        setSaveFailure(error);
      },
    });
  };

  const saveMessages: Record<number, string> = {
    409: t("saveConflict"),
    400: t("saveInvalid"),
    403: t("saveUnavailable"),
    404: t("saveUnavailable"),
  };

  const saveError =
    saveFailure &&
    errorText(
      saveFailure,
      (saveFailure instanceof SdkRequestError && saveMessages[saveFailure.status]) || t("saveFailed"),
    );

  return (
    <section aria-label={t("title", { name })} className="min-w-0 space-y-6">
      {/* react-doctor-disable-next-line react-doctor/no-prevent-default */}
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();

          if (nothingChanged) {
            done();

            return;
          }
          void form.handleSubmit();
        }}
      >
        <header className="flex flex-wrap items-center gap-4 sm:gap-5">
          <PersonAvatar person={person} className="size-16 text-xl" />
          <div className="min-w-48 flex-1">
            <h1 className="text-3xl font-bold tracking-tight break-words">{t("title", { name })}</h1>
            <p className="mt-1 font-mono text-sm break-words text-muted-foreground">{person.username}</p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Link
              href={personPath(id)}
              data-discards-changes
              className={formLinkVariants("outline") + " flex-1 sm:flex-none"}
            >
              {create("cancel")}
            </Link>
            <Button type="submit" className="flex-1 sm:flex-none">
              {t("save")}
            </Button>
          </div>
        </header>
        {saveError && (
          <Alert variant="destructive">
            <AlertTitle>{saveError}</AlertTitle>
          </Alert>
        )}
        <PersonSection id="edit-profile" title={create("profile")}>
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {fields.map(({ field, label, required }) => (
              <Fragment key={field}>
                <form.Field name={field}>
                  {(state) => (
                    <Text
                      name={field}
                      label={label}
                      required={required}
                      type={field === "email" ? "email" : "text"}
                      value={state.state.value}
                      onChange={state.handleChange}
                    />
                  )}
                </form.Field>
                {field === "lastName" && (
                  <Text name="username" label={create("username")} value={person.username ?? ""} readOnly />
                )}
              </Fragment>
            ))}
          </div>
        </PersonSection>
        <PersonSection id="edit-access" title={create("access")}>
          <p className="mb-4 text-sm text-muted-foreground">{t("inheritedNote")}</p>
          <AccessList sides={[groups, roles]} retained={retained} />
        </PersonSection>
      </form>
      <ConfirmPersonChanges
        open={confirming}
        onOpenChange={setConfirming}
        onConfirm={save}
        pending={update.isPending}
        name={name}
        profile={profileChanges}
        access={accessChanges}
        lost={lostItems}
      />
      <form.Field name="groups">
        {(groups) => (
          <form.Field name="roles">
            {(roles) => (
              <AssignmentPicker
                kind={picking ?? "groups"}
                description={t(picking === "roles" ? "pickerRoles" : "pickerGroups")}
                selected={picking === "roles" ? roles.state.value : groups.state.value}
                open={picking !== undefined}
                onOpenChange={(open) => {
                  if (!open) {
                    setPicking(undefined);
                  }
                }}
                onDone={(next) => {
                  if (picking === "roles") {
                    roles.handleChange(next);
                  } else {
                    groups.handleChange(next);
                  }
                  setPicking(undefined);
                }}
              />
            )}
          </form.Field>
        )}
      </form.Field>
    </section>
  );
}
