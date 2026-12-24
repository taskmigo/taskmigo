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

/** What a condition compared in one run, so that a Statement that did not match explains itself. */
export function conditionValues(policy: string, { source, result }: Pick<InputRun, "source" | "result">) {
  const { input } = readInput(source);
  const { principal } = result;
  const values = new Map<string, unknown>();

  if (principal) {
    values.set("principal.id", principal.id).set("principal.username", principal.username);
  }
  if (input) {
    values.set("request.method", input.method).set("request.path", input.path);
  }

  return policyReferences(policy).flatMap((reference): ConditionValue[] => {
    const attribute = reference.startsWith("object.") ? reference.slice("object.".length) : undefined;
    if (attribute === undefined ? !values.has(reference) : !input?.object) {
      return [];
    }

    const value = attribute === undefined ? values.get(reference) : input?.object?.[attribute];
    const identifiesUser = typeof value === "string" && (reference === "principal.id" || reference.endsWith("By"));

    return [{ reference, value: text(value ?? undefined), userId: identifiesUser ? value : undefined }];
  });
}
