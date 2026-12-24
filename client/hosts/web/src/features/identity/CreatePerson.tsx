"use client";

import { useForm } from "@tanstack/react-form";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { routes } from "#/routes.ts";
import { AccessList, type AccessSide } from "./AccessList.tsx";
import { AssignmentPicker, type AssignmentKind, type Choice } from "./AssignmentPicker.tsx";
import { useCreatePerson } from "./people-queries.ts";
import { PersonField } from "./PersonField.tsx";
import { PersonSection } from "./PersonSection.tsx";
import { registrationBody, registrationComplete } from "./registration-form.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

/** An expired session redirects to sign-in instead of showing an error. */
function expiredSession(error: unknown) {
  return error instanceof SdkRequestError && error.status === 401;
}

/** What the person can correct; any other failure keeps the general text. */
function failureMessage(error: unknown, t: ReturnType<typeof useTranslations<"people.create">>) {
  if (error instanceof SdkRequestError && error.status === 409) {
    return t("conflict");
  }
  if (error instanceof SdkRequestError && error.status === 400) {
    return t("invalid");
  }

  return;
}

export function CreatePerson() {
  const t = useTranslations("people.create");
  const router = useRouter();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const mutation = useCreatePerson();
  const { release } = useUnsavedChanges();
  const [picking, setPicking] = useState<AssignmentKind>();

  const defaultValues: {
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    groups: Choice[];
    roles: Choice[];
  } = {
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    groups: [],
    roles: [],
  };

  const form = useForm({
    defaultValues,
    validators: { onChange: ({ value }) => (registrationComplete(value) ? undefined : t("requiredMissing")) },
    onSubmit: async ({ value }) => {
      try {
        await mutation.mutateAsync(registrationBody(value));
        release();
        router.push(routes.people);
      } catch (error) {
        // The mutation keeps the error and the form keeps every entered value.
        recoverSession(error);
      }
    },
  });

  useWarnBeforeLeaving(() => !form.state.isDefaultValue);

  const text = (name: "firstName" | "lastName" | "username" | "email", label: string, required: boolean) => (
    <form.Field name={name}>
      {(field) => (
        <PersonField
          name={name}
          label={label}
          required={required}
          type={name === "email" ? "email" : "text"}
          value={field.state.value}
          disabled={mutation.isPending}
          onChange={(next) => {
            mutation.reset();
            field.handleChange(next);
          }}
        />
      )}
    </form.Field>
  );

  const failure =
    mutation.isError && !expiredSession(mutation.error)
      ? errorText(mutation.error, failureMessage(mutation.error, t))
      : undefined;

  const side = (current: readonly Choice[], kind: "groups" | "roles"): AccessSide => ({
    kind: kind === "groups" ? "group" : "role",
    assigned: current,
    inherited: [],
    edit: {
      original: [],
      addLabel: t(kind === "groups" ? "addGroups" : "addRoles"),
      onChange: (next) => form.setFieldValue(kind, next),
      onAdd: () => setPicking(kind),
    },
  });

  return (
    <section aria-label={t("title")} className="min-w-0 space-y-6">
      {/* react-doctor-disable-next-line react-doctor/no-prevent-default */}
      <form
        className="space-y-6"
        onSubmit={(event) => {
          // TanStack Form owns submission; the browser must not also submit the form.
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <header className="flex flex-wrap items-center gap-4 sm:gap-5">
          <span
            aria-hidden="true"
            className="inline-flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
          >
            <UserPlus className="size-7" />
          </span>
          <div className="min-w-48 flex-1">
            <h1 className="text-3xl font-bold tracking-tight break-words">{t("title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("credentialsNote")}</p>
          </div>
          <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
            {([canSubmit, submitting]) => (
              <div className="flex w-full gap-2 sm:w-auto">
                <Link
                  href={routes.people}
                  data-discards-changes
                  className={formLinkVariants("outline") + " flex-1 sm:flex-none"}
                >
                  {t("cancel")}
                </Link>
                <Button
                  type="submit"
                  className="flex-1 sm:flex-none"
                  disabled={!canSubmit || submitting || mutation.isPending}
                >
                  {submitting || mutation.isPending ? t("adding") : t("title")}
                </Button>
              </div>
            )}
          </form.Subscribe>
        </header>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        <PersonSection id="create-profile" title={t("profile")}>
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {text("firstName", t("firstName"), true)}
            {text("lastName", t("lastName"), true)}
            {text("username", t("username"), true)}
            {text("email", t("email"), false)}
          </div>
        </PersonSection>
        <PersonSection id="create-access" title={t("access")}>
          <form.Subscribe selector={(state) => state.values}>
            {(values) => <AccessList sides={[side(values.groups, "groups"), side(values.roles, "roles")]} />}
          </form.Subscribe>
        </PersonSection>
      </form>
      <form.Field name="groups">
        {(groups) => (
          <form.Field name="roles">
            {(roles) => (
              <AssignmentPicker
                kind={picking ?? "groups"}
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
