import type { ManagedTicketType, TypeStatus } from "@taskmigo/protocol";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

export { managedTicketType, typeStatus, type ManagedTicketType, type TypeStatus } from "@taskmigo/protocol";

export function createTypeInput(key: string, name: string, fieldIds: readonly string[]) {
  return {
    key,
    name,
    fields: [...new Set(fieldIds)].map((fieldId) => ({ fieldId, required: false })),
  };
}

export function typeUpdate(saved: Pick<ManagedTicketType, "name" | "status">, name: string, status: TypeStatus) {
  return {
    ...(name === saved.name ? {} : { name }),
    ...(status === saved.status ? {} : { status }),
  };
}

export function typeMutationFailure(error: unknown) {
  if (error instanceof SdkRequestError) {
    if (error.status === 409) {
      return "The changes conflict with existing data. Check the key and selected fields, then try again.";
    }
    if (error.status === 403) {
      return "You do not have permission to make this change.";
    }
    if (error.status === 400 || error.status === 422) {
      return "The server rejected the submitted values. Review the form and try again.";
    }
  }

  return "The change could not be confirmed. Review the persisted state before trying again.";
}
