import type { ManagedTicketType, TypeStatus } from "@taskmigo/protocol";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

export { managedTicketType, typeStatus, type ManagedTicketType, type TypeStatus } from "@taskmigo/protocol";

export function typeUpdate(saved: Pick<ManagedTicketType, "name" | "status">, name: string, status: TypeStatus) {
  return {
    ...(name === saved.name ? {} : { name }),
    ...(status === saved.status ? {} : { status }),
  };
}

export function typeMutationFailure(error: unknown): "conflict" | "forbidden" | "rejected" | "unconfirmed" {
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
  }

  return "unconfirmed";
}
