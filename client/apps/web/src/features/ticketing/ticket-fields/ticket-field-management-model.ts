import { z } from "zod";
import { WorkspaceRequestError } from "#/host/api/workspace-api.ts";
import { templateField } from "#/features/ticketing/model.ts";

export const fieldDataType = templateField.shape.dataType;
export type FieldDataType = z.infer<typeof fieldDataType>;

export const registeredField = z.object({
  id: z.string(),
  key: z.string(),
  label: z.string(),
  dataType: fieldDataType,
  status: z.enum(["ACTIVE", "ARCHIVED"]),
});

export const registeredFields = z.array(registeredField);
export type RegisteredField = z.infer<typeof registeredField>;

export const fieldDetails = registeredField.extend({
  operators: z.array(z.string()),
  sortable: z.boolean(),
  nullable: z.boolean(),
});

export type FieldDetails = z.infer<typeof fieldDetails>;

export const fieldKeyPattern = "[A-Za-z][A-Za-z0-9_]*";
const keyValidation = new RegExp("^" + fieldKeyPattern + "$");

export function validFieldKey(key: string) {
  return key.length <= 200 && keyValidation.test(key);
}

export function validFieldLabel(label: string) {
  return label.length <= 200 && label.trim().length > 0;
}

export function fieldMutationFailure(error: unknown) {
  if (error instanceof WorkspaceRequestError) {
    if (error.status === 409) {
      return "The changes conflict with an existing field. Check the key and try again.";
    }
    if (error.status === 403) {
      return "You do not have permission to make this change.";
    }
    if (error.status === 400 || error.status === 422) {
      return "The server rejected the submitted values. Review the form and try again.";
    }
    if (error.status === 404) {
      return "This ticket field no longer exists or is unavailable.";
    }
  }

  return "The change could not be confirmed. Review the persisted state before trying again.";
}
