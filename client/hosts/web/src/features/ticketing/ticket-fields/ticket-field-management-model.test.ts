import { SdkError } from "@taskmigo/sdk";
import { describe, expect, it } from "vitest";
import { WorkspaceRequestError } from "#/internal/shared/resources/workspace-api.ts";
import {
  fieldDataType,
  fieldDetails,
  fieldMutationFailure,
  validFieldKey,
  validFieldLabel,
} from "./ticket-field-management-model";

describe("Ticket Field Registry management", () => {
  it("accepts all seven supported types and rejects unknown types", () => {
    expect(fieldDataType.options).toEqual(["STRING", "NUMBER", "BOOLEAN", "DATE", "DATETIME", "UUID", "ENUM"]);
    expect(fieldDataType.safeParse("TEXT").success).toBe(false);
  });

  it("validates the case-sensitive key without normalization", () => {
    for (const key of ["a", "estimatedHours", "Priority_2", "A".repeat(200)]) {
      expect(validFieldKey(key)).toBe(true);
    }
    for (const key of ["", "_priority", "2priority", "priority-key", "priority ", "é", "A".repeat(201)]) {
      expect(validFieldKey(key)).toBe(false);
    }
  });

  it("requires a nonblank label of at most 200 characters", () => {
    expect(validFieldLabel("Ước lượng")).toBe(true);
    expect(validFieldLabel("a".repeat(200))).toBe(true);
    expect(validFieldLabel(" ")).toBe(false);
    expect(validFieldLabel("a".repeat(201))).toBe(false);
  });

  it("parses archived field details without discarding query capabilities", () => {
    const field = {
      id: "field-id",
      key: "hours",
      label: "Hours",
      dataType: "NUMBER",
      status: "ARCHIVED",
      operators: ["EQ"],
      sortable: true,
      nullable: true,
    };

    expect(fieldDetails.parse(field)).toEqual(field);
    expect(fieldDetails.safeParse({ ...field, status: "DELETED" }).success).toBe(false);
    expect(fieldDetails.safeParse({ ...field, operators: undefined }).success).toBe(false);
  });

  it("does not describe a timed-out mutation as a confirmed failure", () => {
    expect(fieldMutationFailure(new SdkError("TIMEOUT"))).toBe(
      "The change could not be confirmed. Review the persisted state before trying again.",
    );
  });

  it("distinguishes denied, conflicting, invalid and missing fields", () => {
    expect(fieldMutationFailure(new WorkspaceRequestError(403))).toContain("permission");
    expect(fieldMutationFailure(new WorkspaceRequestError(409))).toContain("conflict");
    expect(fieldMutationFailure(new WorkspaceRequestError(400))).toContain("rejected");
    expect(fieldMutationFailure(new WorkspaceRequestError(404))).toContain("unavailable");
    expect(fieldMutationFailure(new Error("Unknown error"))).toContain("could not be confirmed");
  });
});
