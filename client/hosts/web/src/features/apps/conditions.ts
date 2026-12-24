import { z } from "zod";
import { isEmpty, readPath, type Scope } from "./references.ts";

/** Asks something about one field of a record. */
export const condition = z.union([
  z.strictObject({ field: z.string(), in: z.array(z.string()).min(1) }),
  z.strictObject({ field: z.string(), notIn: z.array(z.string()).min(1) }),
  z.strictObject({ field: z.string(), present: z.boolean() }),
  /** One item of a list has these values. */
  z.strictObject({ field: z.string(), includes: z.record(z.string(), z.string()) }),
]);

export type Condition = z.output<typeof condition>;

export function isMet(rule: Condition | undefined, record: Scope) {
  if (!rule) {
    return true;
  }
  const value = readPath(record, rule.field);
  if ("present" in rule) {
    return rule.present !== isEmpty(value);
  }
  if ("includes" in rule) {
    const wanted = Object.entries(rule.includes);

    return Array.isArray(value) && value.some((item) => wanted.every(([name, text]) => readPath(item, name) === text));
  }

  return "in" in rule ? rule.in.includes(String(value)) : !rule.notIn.includes(String(value));
}
