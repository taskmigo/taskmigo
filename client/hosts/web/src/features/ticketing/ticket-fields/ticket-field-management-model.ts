import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

export {
  fieldDataType,
  registeredField,
  registeredFields,
  fieldDetails,
  type FieldDataType,
  type FieldDetails,
  type RegisteredField,
} from "@taskmigo/protocol";

export const fieldKeyPattern = "[A-Za-z][A-Za-z0-9_]*";
const keyValidation = new RegExp("^" + fieldKeyPattern + "$");

export function validFieldKey(key: string) {
  return key.length <= 200 && keyValidation.test(key);
}

export function validFieldLabel(label: string) {
  return label.length <= 200 && label.trim().length > 0;
}

/** Why a ticket field change failed; the interface translates each reason. */
export type MutationFailure = "conflict" | "forbidden" | "rejected" | "missing" | "unconfirmed";

export function fieldMutationFailure(error: unknown): MutationFailure {
  if (error instanceof SdkRequestError) {
    if (error.status === 409) {
      return "conflict";
    }
    if (error.status === 403) {
      return "forbidden";
    }
    if (error.status === 400 || error.status === 422) {
      return "rejected";
    }
    if (error.status === 404) {
      return "missing";
    }
  }

  return "unconfirmed";
}
