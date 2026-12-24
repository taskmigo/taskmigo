"use client";

import { useForm } from "@tanstack/react-form";
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { addressOf, type CallAction } from "../definition.ts";
import { InvalidValueError } from "../dynamic-values.ts";
import { choiceSource, type FormField } from "../form-fields.ts";
import {
  chosenRecords,
  initialValues,
  isComplete,
  offeredRecords,
  submittedInput,
  submittedValues,
  type FormSource,
  type FormValues,
} from "../form-values.ts";
import { callOperation, neededInput, readRows, type AppRecord } from "../operations.ts";
import type { Template } from "../text.ts";
import type { FormState } from "./FormFieldInput.tsx";
import { useViews } from "./Views.tsx";

/** Reads the records that the select fields choose from. */
export function useChoices(fields: readonly FormField[]) {
  const sdk = useSDK();

  const reading = fields.flatMap((field) => {
    const from = choiceSource(field);

    return from ? [{ field, from }] : [];
  });

  return useQueries({
    queries: reading.map(({ from: { data } }) => ({
      queryKey: ["apps", data.operation, "choices", data.input ?? {}],
      gcTime: 0,
      queryFn: ({ signal }: { signal: AbortSignal }) => readRows(sdk, data, signal),
    })),
    combine: (results) => {
      const states = reading.map(({ field, from }, index) => {
        const result = results[index];
        const records = result?.data && offeredRecords(field, result.data.rows);

        return { name: field.name, texts: from, result, records };
      });

      const waiting = states.find(({ records }) => records === undefined || records.length === 0);
      const error = waiting?.result?.error ?? undefined;
      let missing: { text: string; error?: Error; retry?: () => void } | undefined;
      if (waiting && error) {
        missing = { text: waiting.texts.failed, error, retry: () => void waiting.result?.refetch() };
      } else if (waiting) {
        missing = { text: waiting.records ? waiting.texts.empty : waiting.texts.loading };
      }

      return {
        records: new Map(states.map(({ name, records }): [string, readonly AppRecord[]] => [name, records ?? []])),
        missing,
        loading: waiting !== undefined && waiting.records === undefined && error === undefined,
      };
    },
  });
}

/** An expired session leads to sign-in instead of showing an error. */
function failedStatus(error: unknown) {
  const status = error instanceof SdkRequestError ? error.status : 0;

  return status === 401 ? undefined : status;
}

/** The state of a form that calls one operation, and keeps what was entered when that fails. */
export function useAppForm({
  fields,
  record: initial,
  choices,
  submit,
  pages,
  template,
  onUnchanged,
  onReview,
}: {
  fields: readonly FormField[];
  record: AppRecord | undefined;
  choices?: ReadonlyMap<string, readonly AppRecord[]> | undefined;
  submit: CallAction;
  pages: Readonly<Record<string, string>>;
  template: (text: string) => Template;
  /** The user saves a record without a change. */
  onUnchanged?: () => void;
  /** Looks at the values before they are sent. Returning true keeps them, until `save` is called. */
  onReview?: (values: FormValues, original: FormValues) => boolean;
}) {
  const id = useId();
  const t = useTranslations("components.values.errors");
  const router = useRouter();
  const sdk = useSDK();
  const locale = useLocale();
  const { show } = useViews();
  const queryClient = useQueryClient();
  const recoverSession = useSessionRecovery();
  // What the form edits. Only a confirmed answer replaces it, so that a refresh never touches what was entered.
  const [record, setRecord] = useState(initial);
  const source: FormSource = { record, choices, locale };
  const original = initialValues(fields, source);
  const { navigate, show: next, message } = submit.onSuccess;

  const inputOf = (values: FormValues) => {
    const scopeOf = (entered: FormValues) => ({
      form: submittedValues(fields, entered, source, submit.onlyChanged),
      choice: chosenRecords(fields, entered, source),
    });

    return submittedInput(
      submit.input,
      scopeOf(values),
      submit.onlyChanged ? { original: scopeOf(original) } : { needed: neededInput(submit.call) },
    );
  };

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => callOperation(sdk, submit.call, inputOf(values)),
    // A page that stays reads its data again. Other pages do that when they are next shown.
    onSuccess: () => queryClient.invalidateQueries({ refetchType: navigate ? "none" : "active" }),
  });

  const save = async (values: FormValues) => {
    try {
      const { data } = await mutation.mutateAsync(values);
      if (navigate) {
        router.push(addressOf(navigate, pages, { result: data }));
      } else if (next !== undefined) {
        show(next);
      } else if (record && typeof data === "object" && data !== null) {
        const saved = { ...record, ...data };
        setRecord(saved);
        form.reset(initialValues(fields, { ...source, record: saved }));
      }
    } catch (error) {
      // The mutation keeps the error and the form keeps every entered value.
      recoverSession(error);
    }
  };

  const form = useForm({
    defaultValues: original,
    validators: {
      onChange: ({ value }) => (isReady(value) ? undefined : "incomplete"),
    },
    onSubmit: async ({ value }) => {
      if (record && submit.onlyChanged && !isChanged(value)) {
        onUnchanged?.();
      } else if (onReview?.(value, original)) {
        mutation.reset();
      } else {
        await save(value);
      }
    },
  });

  /** Without a value for every required field there is nothing to send. */
  const isReady = (values: FormValues) => isComplete(fields, values, record && original);

  const isChanged = (values: FormValues) => JSON.stringify(values) !== JSON.stringify(original);

  const stateOf = (values: FormValues): FormState => ({
    id,
    fields,
    source,
    shown: initial ?? {},
    values,
    disabled: mutation.isPending,
    template,
    change: (field, value) => {
      mutation.reset();
      form.setFieldValue(field.name, value);
      // Values of a dynamic field belong to the record that was chosen before.
      for (const other of fields) {
        if (other.type === "dynamic" && other.definitions.startsWith(`$choice.${field.name}.`)) {
          form.setFieldValue(other.name, {});
        }
      }
    },
  });

  let failure: { reason: string | undefined } | undefined;
  if (mutation.error instanceof InvalidValueError) {
    const { reason, label, limit } = mutation.error;
    failure = { reason: t(reason, { label, limit }) };
  } else if (mutation.isError) {
    const status = failedStatus(mutation.error);

    failure =
      status === undefined ? undefined : { reason: submit.onError[String(status)] ?? submit.onError["default"] };
  }

  return {
    id,
    form,
    original,
    record,
    stateOf,
    isChanged,
    isReady,
    save,
    failure,
    pending: mutation.isPending,
    saved: mutation.isSuccess ? message : undefined,
    reset: () => {
      mutation.reset();
      form.reset();
    },
  };
}
