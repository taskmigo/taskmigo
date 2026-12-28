"use client";

import { useQuery } from "@tanstack/react-query";
import { useForm } from "@tanstack/react-form";
import { useSDK } from "@taskmigo/sdk-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { isExpiredSession, SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { Form } from "#/internal/shared/Form.tsx";
import { routes } from "#/routes.ts";
import { AccessList, type AccessSide } from "./AccessList.tsx";
import { AssignmentPicker, type Choice } from "./AssignmentPicker.tsx";
import { useCreatePerson } from "./people-queries.ts";
import { PersonField } from "./PersonField.tsx";
import { PersonSection } from "./PersonSection.tsx";
import { registrationBody, registrationComplete } from "./registration-form.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

/** What the person can correct; any other failure keeps the general text. */
function failureMessage(error: unknown, t: ReturnType<typeof useTranslations<"people.create">>) {
  if (error instanceof SdkRequestError && error.status === 409) {
    return t("conflict");
  }
  if (error instanceof SdkRequestError && error.status === 400) {
    return t("invalid");
  }
  if (error instanceof SdkRequestError && error.status === 403) {
    return t("refused");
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
  const { open } = useDialogs();
  const sdk = useSDK();

  // Every person joins it, so it is shown with the access and is not part of what is chosen or sent.
  const mandatory = useQuery({
    queryKey: ["assignable", "groups", "mandatory"],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.groups.list({ page: 1, pageSize: 100, managed: true }, { signal })),
  });

  const toFixed = (data: typeof mandatory.data): Choice[] =>
    (data?.data ?? []).flatMap(({ id, code, displayName, mandatory }) =>
      id && mandatory ? [{ id, code: code ?? "", displayName: displayName ?? code ?? id, mandatory }] : [],
    );

  const fixedGroups = toFixed(mandatory.data);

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
        await mutation.mutateAsync(registrationBody(value), {
          // Skipped when the user has left meanwhile.
          onSuccess: () => {
            release();
            router.push(routes.people);
          },
        });
      } catch (error) {
        // The mutation keeps the error and the form keeps every entered value.
        recoverSession(error);
      }
    },
  });

  // Stays set after success, until the list of people opens.
  const saving = mutation.isPending || mutation.isSuccess;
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
          disabled={saving}
          onChange={(next) => {
            mutation.reset();
            field.handleChange(next);
          }}
        />
      )}
    </form.Field>
  );

  const failure =
    mutation.isError && !isExpiredSession(mutation.error)
      ? errorText(mutation.error, failureMessage(mutation.error, t))
      : undefined;

  async function pick(kind: "groups" | "roles") {
    // The picker must not offer to uncheck a Group whose lookup is still under way.
    let { data } = mandatory;

    if (kind === "groups" && !mandatory.isSuccess) {
      const result = await mandatory.refetch({ cancelRefetch: false });
      data = result.data;
    }

    const fixed = kind === "groups" ? toFixed(data) : [];
    const picked = await open(AssignmentPicker, { kind, selected: form.state.values[kind], fixed });

    if (picked) {
      form.setFieldValue(kind, picked);
    }
  }

  const side = (current: readonly Choice[], kind: "groups" | "roles"): AccessSide => ({
    kind: kind === "groups" ? "group" : "role",
    assigned:
      kind === "groups"
        ? [...fixedGroups, ...current.filter((item) => !fixedGroups.some((fixed) => fixed.id === item.id))]
        : current,
    inherited: [],
    edit: {
      original: [],
      addLabel: t(kind === "groups" ? "addGroups" : "addRoles"),
      onChange: (next) =>
        form.setFieldValue(
          kind,
          next.filter((item) => !item.mandatory),
        ),
      onAdd: () => void pick(kind),
    },
  });

  return (
    <section aria-label={t("title")} className="min-w-0 space-y-6">
      <Form form={form} className="space-y-6">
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
          <form.Subscribe selector={(state) => state.canSubmit}>
            {(canSubmit) => (
              <div className="flex w-full gap-2 sm:w-auto">
                <Link
                  href={routes.people}
                  data-discards-changes
                  className={formLinkVariants("outline") + " flex-1 sm:flex-none"}
                >
                  {t("cancel")}
                </Link>
                <Button type="submit" className="flex-1 sm:flex-none" disabled={!canSubmit || saving}>
                  {saving ? t("adding") : t("title")}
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
          {mandatory.isError && (
            <Alert variant="destructive" className="mb-4">
              <AlertTitle>{t("mandatoryUnavailableTitle")}</AlertTitle>
              <AlertDescription>
                {t("mandatoryUnavailable")}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => void mandatory.refetch()}
                >
                  {t("retry")}
                </Button>
              </AlertDescription>
            </Alert>
          )}
          <form.Subscribe selector={(state) => state.values}>
            {(values) => (
              <AccessList sides={[side(values.groups, "groups"), side(values.roles, "roles")]} disabled={saving} />
            )}
          </form.Subscribe>
        </PersonSection>
      </Form>
    </section>
  );
}
