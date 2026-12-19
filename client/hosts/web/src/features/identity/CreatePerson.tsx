"use client";

import { useForm } from "@tanstack/react-form";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, formLinkVariants } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { routes } from "#/routes.ts";
import { AssignmentPicker, type AssignmentKind, type Choice } from "./AssignmentPicker.tsx";
import { useCreatePerson } from "./people-queries.ts";
import { registrationBody, registrationComplete } from "./registration-form.ts";

/** An expired session redirects to sign-in instead of showing an error. */
function expiredSession(error: unknown) {
  return error instanceof SdkRequestError && error.status === 401;
}

function failureMessage(error: unknown, t: ReturnType<typeof useTranslations<"people.create">>) {
  if (error instanceof SdkRequestError && error.status === 409) {
    return t("conflict");
  }
  if (error instanceof SdkRequestError && error.status === 400) {
    return t("invalid");
  }

  return error instanceof Error ? error.message : t("failed");
}

function Assignments({
  kind,
  label,
  addLabel,
  items,
  disabled,
  onRemove,
  onAdd,
}: {
  kind: AssignmentKind;
  label: string;
  addLabel: string;
  items: readonly Choice[];
  disabled: boolean;
  onRemove: (id: string) => void;
  onAdd: () => void;
}) {
  const t = useTranslations("people.create");

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">
        {label} ({items.length})
      </p>
      <ul className="flex flex-wrap gap-2" aria-label={label}>
        {items.map((item) => (
          <li key={item.id}>
            <Badge variant="secondary" className="max-w-full gap-1 break-words whitespace-normal">
              {item.displayName}
              <button
                type="button"
                className="inline-flex size-5 items-center justify-center pointer-coarse:size-11"
                aria-label={t("remove", { name: item.displayName })}
                disabled={disabled}
                onClick={() => onRemove(item.id)}
              >
                <X className="size-3" />
              </button>
            </Badge>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onAdd} data-kind={kind}>
        <Plus />
        {addLabel}
      </Button>
    </div>
  );
}

export function CreatePerson() {
  const t = useTranslations("people.create");
  const router = useRouter();
  const recoverSession = useSessionRecovery();
  const mutation = useCreatePerson();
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
        router.push(routes.people);
      } catch (error) {
        // The mutation keeps the error and the form keeps every entered value.
        recoverSession(error);
      }
    },
  });

  const text = (name: "firstName" | "lastName" | "username" | "email", label: string, required: boolean) => (
    <form.Field name={name}>
      {(field) => (
        <div className="space-y-2">
          <Label htmlFor={"person-" + name}>
            {label}
            {required && <span className="text-destructive"> *</span>}
          </Label>
          <FormInput
            id={"person-" + name}
            type={name === "email" ? "email" : "text"}
            value={field.state.value}
            required={required}
            autoComplete="off"
            disabled={mutation.isPending}
            onBlur={field.handleBlur}
            onChange={(event) => {
              mutation.reset();
              field.handleChange(event.target.value);
            }}
          />
        </div>
      )}
    </form.Field>
  );

  const failure = mutation.isError && !expiredSession(mutation.error) ? failureMessage(mutation.error, t) : undefined;

  return (
    <section aria-label={t("title")} className="min-w-0 space-y-6">
      {/* react-doctor-disable-next-line react-doctor/no-prevent-default */}
      <form
        className="grid max-w-6xl gap-6 lg:grid-cols-2 lg:items-start"
        onSubmit={(event) => {
          // TanStack Form owns submission; the browser must not also submit the form.
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="space-y-2 lg:col-span-2">
          <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("credentialsNote")}</p>
        </div>
        {failure && (
          <Alert variant="destructive" className="lg:col-span-2">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        <fieldset className="rounded-lg border p-4 sm:p-6" disabled={mutation.isPending}>
          <legend className="px-1 text-sm font-semibold">{t("profile")}</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {text("firstName", t("firstName"), true)}
            {text("lastName", t("lastName"), true)}
            {text("username", t("username"), true)}
            {text("email", t("email"), false)}
          </div>
        </fieldset>
        <fieldset className="grid gap-6 rounded-lg border p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-1 xl:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">{t("access")}</legend>
          <form.Field name="groups">
            {(field) => (
              <Assignments
                kind="groups"
                label={t("groups")}
                addLabel={t("addGroups")}
                items={field.state.value}
                disabled={mutation.isPending}
                onRemove={(id) => field.handleChange(field.state.value.filter((item) => item.id !== id))}
                onAdd={() => setPicking("groups")}
              />
            )}
          </form.Field>
          <form.Field name="roles">
            {(field) => (
              <Assignments
                kind="roles"
                label={t("roles")}
                addLabel={t("addRoles")}
                items={field.state.value}
                disabled={mutation.isPending}
                onRemove={(id) => field.handleChange(field.state.value.filter((item) => item.id !== id))}
                onAdd={() => setPicking("roles")}
              />
            )}
          </form.Field>
        </fieldset>
        <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
          {([canSubmit, submitting]) => (
            <div className="flex flex-wrap justify-end gap-2 lg:col-span-2">
              <Link href={routes.people} className={formLinkVariants("outline")}>
                {t("cancel")}
              </Link>
              <Button type="submit" disabled={!canSubmit || submitting || mutation.isPending}>
                {submitting || mutation.isPending ? t("adding") : t("title")}
              </Button>
            </div>
          )}
        </form.Subscribe>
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
