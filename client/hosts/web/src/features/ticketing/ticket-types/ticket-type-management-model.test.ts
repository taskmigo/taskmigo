import { describe, expect, it } from "vitest";
import { WorkspaceRequestError } from "#/internal/shared/resources/workspace-api.ts";
import { createTypeInput, managedTicketType, typeMutationFailure, typeUpdate } from "./ticket-type-management-model";

describe("Ticket Type management", () => {
  const saved = { name: "Task", status: "ACTIVE" } as const;

  it("creates the initial Template using stable registered field identities", () => {
    expect(createTypeInput("task", "Task", ["field-a", "field-b", "field-a"])).toEqual({
      key: "task",
      name: "Task",
      fields: [
        { fieldId: "field-a", required: false },
        { fieldId: "field-b", required: false },
      ],
    });

    expect(createTypeInput("empty", "Empty", []).fields).toEqual([]);
  });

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
    expect(typeMutationFailure(new WorkspaceRequestError(403))).toContain("permission");
    expect(typeMutationFailure(new WorkspaceRequestError(409))).toContain("conflict");
  });
});
