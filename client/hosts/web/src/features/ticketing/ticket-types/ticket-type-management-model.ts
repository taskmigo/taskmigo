import { z } from "zod";
import { WorkspaceRequestError } from "#/internal/shared/resources/workspace-api.ts";
import { ticketType, templateField } from "#/features/ticketing/model.ts";

export const typeStatus = z.enum(["ACTIVE", "RETIRED"]);
export type TypeStatus = z.infer<typeof typeStatus>;

export const managedTicketType = ticketType.extend({
  key: z.string(),
  status: typeStatus,
  currentTemplate: z.object({ id: z.string(), fields: z.array(templateField) }),
});

export type ManagedTicketType = z.infer<typeof managedTicketType>;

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
  if (error instanceof WorkspaceRequestError) {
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
