import { readInput } from "./input-document.ts";
import type { InputRun } from "./playground-inputs.ts";
import { policyReferences } from "./policy-assist.ts";

export interface ConditionValue {
  reference: string;
  /** Absent when the input gives the attribute no value. */
  value: string | undefined;
  /** The User that the value identifies. */
  userId: string | undefined;
}

const text = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

/** What the conditions of one request could read. */
export interface ConditionInput {
  principal: { id: string; username?: string | undefined } | undefined;
  request: { method: string; path: string } | undefined;
  /** What the request sends, when it is known. */
  body?: Record<string, unknown> | undefined;
  object: Record<string, unknown> | undefined;
}

export function runInput({ source, result }: Pick<InputRun, "source" | "result">): ConditionInput {
  const { input } = readInput(source);

  const { method, path, body, object } = input ?? {};

  return {
    principal: result.principal ?? undefined,
    request: method && path ? { method, path } : undefined,
    body,
    object,
  };
}

/** What a condition compared, so that a Statement that did not match explains itself. */
export function conditionValues(policy: string, { principal, request, body, object }: ConditionInput) {
  const values = new Map<string, unknown>();

  if (principal) {
    values.set("principal.id", principal.id).set("principal.username", principal.username);
  }
  if (request) {
    values.set("request.method", request.method).set("request.path", request.path);
  }
  if (body) {
    for (const reference of policyReferences(policy)) {
      if (reference.startsWith("request.body.")) {
        values.set(reference, body[reference.slice("request.body.".length)]);
      }
    }
  }

  return policyReferences(policy).flatMap((reference): ConditionValue[] => {
    const attribute = reference.startsWith("object.") ? reference.slice("object.".length) : undefined;
    if (attribute === undefined ? !values.has(reference) : !object) {
      return [];
    }

    const value = attribute === undefined ? values.get(reference) : object?.[attribute];
    const identifiesUser = typeof value === "string" && (reference === "principal.id" || reference.endsWith("By"));

    return [{ reference, value: text(value ?? undefined), userId: identifiesUser ? value : undefined }];
  });
}
