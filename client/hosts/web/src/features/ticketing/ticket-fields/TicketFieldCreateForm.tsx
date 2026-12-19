"use client";

import { useForm } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useRouter } from "next/navigation";
import { ticketFieldPath } from "#/routes.ts";
import {
  fieldDataType,
  fieldKeyPattern,
  fieldMutationFailure,
  validFieldKey,
  validFieldLabel,
  type FieldDataType,
} from "./ticket-field-management-model";
import { useCreateTicketField } from "./ticket-field-queries";

const options = fieldDataType.options.map((value) => ({ value, label: value }));

export function TicketFieldCreateForm({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const mutation = useCreateTicketField();

  const defaultValues: { key: string; label: string; dataType: FieldDataType | "" } = {
    key: "",
    label: "",
    dataType: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onChange: ({ value }) =>
        validFieldKey(value.key) && validFieldLabel(value.label) && value.dataType
          ? undefined
          : "Invalid field definition.",
    },
    onSubmit: async ({ value }) => {
      if (!value.dataType) {
        return;
      }
      try {
        const created = await mutation.mutateAsync({ ...value, dataType: value.dataType });
        router.push(ticketFieldPath(created.id));
      } catch {
        // Mutation state retains the error and the form retains its values.
        return;
      }
    },
  });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Create ticket field</h1>
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="space-y-4 rounded-lg border p-4">
          <h2 className="font-semibold">Properties</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <form.Field name="key">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-field-key">Key</Label>
                  <FormInput
                    id="new-field-key"
                    value={field.state.value}
                    required
                    maxLength={200}
                    pattern={fieldKeyPattern}
                    aria-describedby="new-field-key-help"
                    disabled={mutation.isPending}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      mutation.reset();
                      field.handleChange(event.target.value);
                    }}
                  />
                  <p id="new-field-key-help" className="text-sm text-muted-foreground">
                    Start with a letter; use letters, digits and underscores. The key cannot be changed after creation.
                  </p>
                </div>
              )}
            </form.Field>
            <form.Field name="label">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-field-name">Name</Label>
                  <FormInput
                    id="new-field-name"
                    value={field.state.value}
                    required
                    maxLength={200}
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
            <form.Field name="dataType">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-field-data-type">Data type</Label>
                  <Select
                    items={options}
                    value={field.state.value}
                    required
                    disabled={mutation.isPending}
                    onValueChange={(value) => {
                      const parsed = fieldDataType.safeParse(value);
                      mutation.reset();
                      field.handleChange(parsed.success ? parsed.data : "");
                    }}
                  >
                    <FormSelectTrigger id="new-field-data-type" aria-describedby="new-field-type-help">
                      <SelectValue placeholder="Choose a data type" />
                    </FormSelectTrigger>
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p id="new-field-type-help" className="text-sm text-muted-foreground">
                    The data type cannot be changed after creation.
                  </p>
                </div>
              )}
            </form.Field>
          </div>
        </div>
        <form.Subscribe selector={(state) => [state.values, state.canSubmit, state.isSubmitting] as const}>
          {([values, canSubmit, submitting]) => (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                disabled={
                  !canSubmit ||
                  submitting ||
                  mutation.isPending ||
                  !validFieldKey(values.key) ||
                  !validFieldLabel(values.label) ||
                  !values.dataType
                }
              >
                {submitting ? "Creating…" : "Create ticket field"}
              </Button>
              <Button type="button" variant="outline" disabled={submitting || mutation.isPending} onClick={onCancel}>
                Cancel
              </Button>
            </div>
          )}
        </form.Subscribe>
        {mutation.isError && (
          <Alert variant="destructive">
            <AlertTitle>Unable to create ticket field</AlertTitle>
            <AlertDescription>{fieldMutationFailure(mutation.error)}</AlertDescription>
          </Alert>
        )}
      </form>
    </section>
  );
}
