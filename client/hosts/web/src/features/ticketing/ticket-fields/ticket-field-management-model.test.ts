import { SdkError } from "@taskmigo/sdk";
import { describe, expect, it } from "vitest";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { fieldDataType, fieldDetails, fieldMutationFailure, validFieldKey } from "./ticket-field-management-model";

describe("Ticket Field Registry management", () => {
  it("accepts all seven supported types and rejects unknown types", () => {
    expect(fieldDataType.options).toEqual(["STRING", "NUMBER", "BOOLEAN", "DATE", "DATETIME", "UUID", "ENUM"]);
    expect(fieldDataType.safeParse("TEXT").success).toBe(false);
  });

  it(
    "validates the case-sensitive key without normalization",
    { meta: { requirement: ["TICKET-FIELD-FR-0004", "TICKET-FIELD-BR-0003", "TICKET-FIELD-BR-0001"] } },
    () => {
      for (const key of ["a", "estimatedHours", "Priority_2", "A".repeat(200)]) {
        expect(validFieldKey(key)).toBe(true);
      }
      for (const key of ["", "_priority", "2priority", "priority-key", "priority ", "é", "A".repeat(201)]) {
        expect(validFieldKey(key)).toBe(false);
      }
    },
  );

  it(
    "parses archived field details without discarding query capabilities",
    { meta: { requirement: ["TICKET-FIELD-FR-0001", "TICKET-FIELD-FR-0002", "TICKET-FIELD-FR-0003"] } },
    () => {
      const field = {
        id: "field-id",
        key: "hours",
        labels: { en: "Hours", vi: "Số giờ" },
        publishedOptions: [],
        dataType: "NUMBER",
        status: "ARCHIVED",
        operators: ["EQ"],
        sortable: true,
        nullable: true,
      };

      expect(fieldDetails.parse(field)).toEqual(field);
      expect(fieldDetails.safeParse({ ...field, status: "DELETED" }).success).toBe(false);
      expect(fieldDetails.safeParse({ ...field, operators: undefined }).success).toBe(false);
    },
  );

  it("does not describe a timed-out mutation as a confirmed failure", () => {
    expect(fieldMutationFailure(new SdkError("TIMEOUT"))).toBe("unconfirmed");
  });

  it("distinguishes denied, conflicting, invalid and missing fields", () => {
    expect(fieldMutationFailure(new SdkRequestError(403))).toBe("forbidden");
    expect(fieldMutationFailure(new SdkRequestError(409))).toBe("conflict");
    expect(fieldMutationFailure(new SdkRequestError(400))).toBe("rejected");
    expect(fieldMutationFailure(new SdkRequestError(404))).toBe("missing");
    expect(fieldMutationFailure(new Error("Unknown error"))).toBe("unconfirmed");
  });
});
