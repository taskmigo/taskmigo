import { describe, expect, it } from "vitest";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { managedTicketType, typeMutationFailure, typeUpdate } from "./ticket-type-management-model";
import { Features } from "../../../../../../test/tags";

describe("Ticket Type management", { tags: [Features.TicketTypes] }, () => {
  const saved = { name: "Task", status: "ACTIVE" } as const;

  it("patches only changed metadata, never identity, appearance or Template", () => {
    expect(typeUpdate(saved, "Task", "ACTIVE")).toEqual({});
    expect(typeUpdate(saved, "Work", "ACTIVE")).toEqual({ name: "Work" });
    expect(typeUpdate(saved, "Task", "RETIRED")).toEqual({ status: "RETIRED" });

    expect(typeUpdate({ name: "Task", status: "RETIRED" }, "Work", "ACTIVE")).toEqual({
      name: "Work",
      status: "ACTIVE",
    });
  });

  it("rejects management responses without an immutable key, valid lifecycle or current Template", () => {
    const valid = {
      id: "type-id",
      key: "task",
      name: "Task",
      status: "ACTIVE",
      currentTemplate: { id: "v1", fields: [] },
    };

    expect(managedTicketType.safeParse(valid).success).toBe(true);
    expect(managedTicketType.safeParse({ ...valid, key: undefined }).success).toBe(false);
    expect(managedTicketType.safeParse({ ...valid, status: "DELETED" }).success).toBe(false);
    expect(managedTicketType.safeParse({ ...valid, currentTemplate: undefined }).success).toBe(false);
  });

  it("distinguishes denied and conflicting mutations", () => {
    expect(typeMutationFailure(new SdkRequestError(403))).toBe("forbidden");
    expect(typeMutationFailure(new SdkRequestError(409))).toBe("conflict");
  });
});
