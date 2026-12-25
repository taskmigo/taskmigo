import type { AclLogDetail } from "@taskmigo/protocol";
import type { ConditionInput } from "../playground/condition-values.ts";

/** What conditions could read in a recorded request. The log keeps only the object attributes they compared. */
export function conditionInput({ entry, object }: AclLogDetail): ConditionInput {
  return {
    principal: { id: entry.actorId, username: entry.actorUsername ?? undefined },
    request: { method: entry.method, path: entry.path },
    object: object.state === "FOUND" ? object.values : undefined,
  };
}

/** What the request sent, when it is an object whose fields a condition could read. */
export function sentBody({ input: { body } }: AclLogDetail) {
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined;
}

/** The cookies of a Cookie header. */
export function cookiePairs(header: string) {
  return header.split(/;\s*/).flatMap((pair) => {
    const at = pair.indexOf("=");

    return pair ? [{ name: at === -1 ? pair : pair.slice(0, at), value: at === -1 ? "" : pair.slice(at + 1) }] : [];
  });
}

/** Gives every part the offset where it starts, which tells equal parts apart. */
export function placed<Part>(parts: readonly Part[], text: (part: Part) => string) {
  let end = 0;

  return parts.map((part) => {
    const start = end;
    end += text(part).length;

    return { ...part, start };
  });
}
