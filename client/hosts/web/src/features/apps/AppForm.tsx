"use client";

import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants } from "@taskmigo/ui/Form";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AccessField } from "#/features/identity/AccessField.tsx";
import { TextField } from "#/features/shared/form/TextField.tsx";
import { Section } from "#/features/shared/Section.tsx";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { addressOf, type CallAction } from "./definition.ts";
import { initialValues, isComplete, submittedValues, type FormField } from "./form-values.ts";
import { changeOperation } from "./operations.ts";
import { resolveReferences } from "./references.ts";

export interface AppFormContent {
  /** The texts are already in the language of the user. */
  title: string;
  description: string;
  icon: LucideIcon;
  submitLabel: string;
  submittingLabel: string;
  cancelLabel: string;
  failed: string;
  sections: readonly { title: string; fields: readonly FormField[] }[];
  submit: CallAction;
  cancelPath: string;
  pages: Readonly<Record<string, string>>;
}

/** An expired session leads to sign-in instead of showing an error. */
function failedStatus(error: unknown) {
  const status = error instanceof SdkRequestError ? error.status : 0;

  return status === 401 ? undefined : status;
}

/** A form that calls one operation, and keeps what was entered when that fails. */
export function AppForm({
  title,
  description,
  icon: Icon,
  submitLabel,
  submittingLabel,
  cancelLabel,
  failed,
  sections,
  submit,
  cancelPath,
  pages,
}: AppFormContent) {
  const router = useRouter();
  const sdk = useSDK();
  const queryClient = useQueryClient();
  const recoverSession = useSessionRecovery();
  const fields = sections.flatMap((section) => section.fields);

  const mutation = useMutation({
    mutationFn: async (values: Record<string, unknown>) => changeOperation(submit.call, submit.input)(sdk, values),
    // Lists read again when they are next shown.
    onSuccess: () => queryClient.invalidateQueries({ refetchType: "none" }),
  });

  const form = useForm({
    defaultValues: initialValues(fields),
    validators: { onChange: ({ value }) => (isComplete(fields, value) ? undefined : "incomplete") },
    onSubmit: async ({ value }) => {
      try {
        const input = resolveReferences(submit.input, { form: submittedValues(value) }) as Record<string, unknown>;
        const result = await mutation.mutateAsync(input);
        if (submit.onSuccess) {
          router.push(addressOf(submit.onSuccess.navigate, pages, result));
        }
      } catch (error) {
        // The mutation keeps the error and the form keeps every entered value.
        recoverSession(error);
      }
    },
  });

  const status = mutation.isError ? failedStatus(mutation.error) : undefined;
  const reason = status === undefined ? undefined : (submit.onError[String(status)] ?? submit.onError["default"]);

  return (
    <section aria-label={title} className="min-w-0">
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
            <Icon className="size-7" />
          </span>
          <div className="min-w-48 flex-1">
            <h1 className="text-3xl font-bold tracking-tight break-words">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
            {([canSubmit, submitting]) => (
              <div className="flex w-full gap-2 sm:w-auto">
                <Link href={cancelPath} className={formLinkVariants("outline") + " flex-1 sm:flex-none"}>
                  {cancelLabel}
                </Link>
                <Button
                  type="submit"
                  className="flex-1 sm:flex-none"
                  disabled={!canSubmit || submitting || mutation.isPending}
                >
                  {submitting || mutation.isPending ? submittingLabel : submitLabel}
                </Button>
              </div>
            )}
          </form.Subscribe>
        </header>
        {status !== undefined && (
          <Alert variant="destructive">
            <AlertTitle>{failed}</AlertTitle>
            {reason !== undefined && <AlertDescription>{reason}</AlertDescription>}
          </Alert>
        )}
        {sections.map((section) => (
          <Section key={section.title} title={section.title}>
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {section.fields.map((field) => (
                <form.Field key={field.name} name={field.name}>
                  {({ state, handleChange }) => {
                    if (typeof state.value !== "string") {
                      return (
                        <div className="min-w-0 sm:col-span-2">
                          <AccessField value={state.value} onChange={handleChange} />
                        </div>
                      );
                    }

                    return (
                      field.type !== "access" && (
                        <TextField
                          id={`field-${field.name}`}
                          label={field.label}
                          required={field.required}
                          type={field.type}
                          value={state.value}
                          disabled={mutation.isPending}
                          onChange={(next) => {
                            mutation.reset();
                            handleChange(next);
                          }}
                        />
                      )
                    );
                  }}
                </form.Field>
              ))}
            </div>
          </Section>
        ))}
      </form>
    </section>
  );
}
