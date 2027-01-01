import type { PlaygroundDraft } from "@taskmigo/protocol";
import { describe, expect, it } from "vitest";
import { coveredOperations, findOperation, sharedAttributes } from "./operations.ts";
import { completePolicy, policyUse } from "./policy-assist.ts";
import { catalogOf, operations } from "./playground-fixtures.ts";
import { Features } from "../../../../../../test/tags";

const meta = { requirement: ["AUTHORIZATION-FR-0010", "AUTHORIZATION-UI-0003"] };

const covered = (method: string, path: string) =>
  coveredOperations(operations, { method, path }).map((operation) => `${operation.method} ${operation.path}`);

const shared = (path: string) =>
  sharedAttributes(coveredOperations(operations, { method: "*", path })).map((attribute) => attribute.path);

/** `|` marks the caret. */
function complete(marked: string, scope: PlaygroundDraft["scope"] = "object") {
  const cursor = marked.indexOf("|");
  const source = marked.replace("|", "");
  const attributes = operations[1]?.attributes ?? [];

  return completePolicy(source, cursor, scope, attributes, catalogOf()).map((suggestion) => ({
    ...suggestion,
    result: source.slice(0, suggestion.start) + suggestion.insertText + source.slice(suggestion.end),
  }));
}

describe("Actions a draft covers", { tags: [Features.Access], meta }, () => {
  it("matches the whole path and the exact method or every method", () => {
    expect(covered("PATCH", "/api/v0/tickets/.*")).toEqual(["PATCH /api/v0/tickets/{ticketId}"]);
    expect(covered("GET", "/api/v0/tickets/.*")).toEqual([]);
    expect(covered("*", "/api/v0/tickets(/.*)?")).toHaveLength(2);
    expect(covered("*", "/api/v0/(")).toEqual([]);
  });

  it("offers only attributes that every covered resource has", () => {
    expect(shared("/api/v0/users(/.*)?")).toEqual(["username"]);
    expect(shared("/api/v0/.*")).toEqual([]);
    expect(shared("/api/v0/tickets/.*")).toContain("severity");
  });

  it("finds the action of a request, a fixed path before a variable one", () => {
    expect(findOperation(operations, "PATCH", "/api/v0/tickets/t-42")?.path).toBe("/api/v0/tickets/{ticketId}");
    expect(findOperation(operations, "GET", "/api/v0/users/search")?.path).toBe("/api/v0/users/search");
    expect(findOperation(operations, "GET", "/api/v0/tickets/t-42/history")).toBeUndefined();
  });
});

describe("Draft condition", { tags: [Features.Access], meta }, () => {
  it("finds the attributes and the values they are compared with", () => {
    const policy = `object.severity == "critical" // object.ignored == 1
      && object.createdBy != principal.id
      && (contains(object.title, "[LOCKED]") || object.estimate >= 5 || object.severity == "high")`;

    expect(policyUse(policy)).toEqual(
      new Map([
        ["severity", new Set(["critical", "high"])],
        ["createdBy", new Set()],
        ["title", new Set(["[LOCKED]"])],
        ["estimate", new Set(["5"])],
      ]),
    );
  });

  it("offers attributes with their label, and the User and request", () => {
    expect(complete("object.cu|")).toMatchObject([
      { label: "object.customerImpact", detail: "Customer impact · BOOLEAN", result: "object.customerImpact" },
    ]);

    expect(complete("|").map(({ label }) => label)).toEqual(
      expect.arrayContaining(["object.severity", "principal.id", "request.path"]),
    );

    expect(complete("principal.u|")).toMatchObject([{ result: "principal.username" }]);
  });

  it("offers the options of an Enum Field, also inside a started string", () => {
    expect(complete("object.severity == |").map(({ label }) => label)).toEqual(["critical", "high", "low", "urgent"]);
    expect(complete('object.severity == "cr|"')).toMatchObject([{ result: 'object.severity == "critical"' }]);
    expect(complete('contains(object.tags, "|")')[0]).toMatchObject({ result: 'contains(object.tags, "api")' });
  });

  it("helps to write a Request condition, which has no object", () => {
    expect(complete("|", "request").map(({ label }) => label)).toEqual(["return true;", "return "]);

    const references = complete("return |", "request").map(({ label }) => label);

    expect(references).toContain("request.method");
    expect(references).not.toContain("object.severity");
  });
});
