import type { aclLogsContract, HandlerInput } from "@taskmigo/protocol";
import { literal } from "#/modules/identity/identity-query.ts";

type Inputs = {
  list: HandlerInput<(typeof aclLogsContract)["list"]>;
  statements: HandlerInput<(typeof aclLogsContract)["statements"]>;
};

const contains = (field: string, value: string) => `contains(object.${field}, ${literal(value)})`;
const equals = (field: string, value: string) => `object.${field} == ${literal(value)}`;

const both = (parts: readonly (string | false | undefined)[]) =>
  parts.filter((part) => typeof part === "string" && part !== "").join(" && ") || undefined;

/** An expression wins over the basic fields; empty values are ignored. */
export function aclLogFilter({ basic, expression }: Pick<Inputs["list"], "basic" | "expression">) {
  if (expression?.trim()) {
    return expression;
  }

  const actor = basic?.actorName?.trim();
  const path = basic?.path?.trim();
  const id = basic?.id?.trim();

  return both([
    id && equals("id", id),
    actor && `(${contains("actorName", actor)} || ${contains("actorUsername", actor)})`,
    basic?.method && equals("method", basic.method),
    path && contains("path", path),
    basic?.allowed && `object.allowed == ${basic.allowed}`,
  ]);
}

export function aclLogStatementFilter(basic: Inputs["statements"]["basic"]) {
  const code = basic?.code?.trim();

  return both([
    code && contains("code", code),
    basic?.effect && equals("effect", basic.effect),
    basic?.result && equals("result", basic.result),
    basic?.scope && equals("scope", basic.scope),
  ]);
}
