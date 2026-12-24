import { z } from "zod";
import { readPath, type Scope } from "./references.ts";

/** Compares one field of a record with a list of values. */
export const condition = z.union([
  z.strictObject({ field: z.string(), in: z.array(z.string()).min(1) }),
  z.strictObject({ field: z.string(), notIn: z.array(z.string()).min(1) }),
]);

export type Condition = z.output<typeof condition>;

export function isMet(rule: Condition | undefined, record: Scope) {
  if (!rule) {
    return true;
  }
  const value = String(readPath(record, rule.field));

  return "in" in rule ? rule.in.includes(value) : !rule.notIn.includes(value);
}
