import { SdkError } from "@taskmigo/sdk";
import { describe, expect, it } from "vitest";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { fieldDataType, fieldDetails, fieldMutationFailure, validFieldKey } from "./ticket-field-management-model";
import { Features } from "../../../../../../test/tags";

describe("Ticket Field Registry management", { tags: [Features.TicketFields] }, () => {
  it("accepts all seven supported types and rejects unknown types", () => {
    expect(fieldDataType.options).toEqual(["STRING", "NUMBER", "BOOLEAN", "DATE", "DATETIME", "UUID", "ENUM"]);
    expect(fieldDataType.safeParse("TEXT").success).toBe(false);
  });

  it.each([
    { scenario: "a single lowercase letter", key: "a", result: "accepted" },
    { scenario: "a camelCase key", key: "estimatedHours", result: "accepted" },
    { scenario: "uppercase start, underscore and digit", key: "Priority_2", result: "accepted" },
    { scenario: "200 uppercase letters", key: "A".repeat(200), result: "accepted" },
    { scenario: "empty input", key: "", result: "rejected" },
    { scenario: "a leading underscore", key: "_priority", result: "rejected" },
    { scenario: "a leading digit", key: "2priority", result: "rejected" },
    { scenario: "a hyphenated key", key: "priority-key", result: "rejected" },
    { scenario: "a trailing space", key: "priority ", result: "rejected" },
    { scenario: "a non-ASCII letter", key: "é", result: "rejected" },
    { scenario: "201 uppercase letters", key: "A".repeat(201), result: "rejected" },
  ])(
    "validates $scenario as $result",
    {
      meta: {
        requirement: ["TICKET-FIELD-FR-0004", "TICKET-FIELD-BR-0003", "TICKET-FIELD-BR-0001"],
        testcase: ["TICKETS-TC-0001:5sJc9czs"],
      },
    },
    ({ key, result }) => {
      expect(validFieldKey(key)).toBe(result === "accepted");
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
