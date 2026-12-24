import type { AppPage } from "@taskmigo/protocol";
import { z } from "zod";

const dataSource = z.strictObject({ operation: z.string() });

const block = z.strictObject({
  component: z.string(),
  data: z
    .string()
    .regex(/^\$data\.\w+$/)
    .optional(),
  props: z.record(z.string(), z.unknown()).default({}),
});

/** The parts of a page file that this host understands. An unknown key is an error, never ignored. */
const pageDefinition = z.strictObject({
  data: z.record(z.string(), dataSource).default({}),
  layout: z.array(block).min(1),
});

export type DataSource = z.infer<typeof dataSource>;
export type Block = z.infer<typeof block>;

/** Replaces `$params.name` by the value that the address has for it. */
function withParameters(properties: Record<string, unknown>, parameters: AppPage["params"]) {
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => {
      if (typeof value !== "string" || !value.startsWith("$params.")) {
        return [key, value];
      }
      const name = value.slice("$params.".length);
      if (!Object.hasOwn(parameters, name)) {
        throw new TypeError(`Unknown parameter: ${name}`);
      }

      return [key, parameters[name]];
    }),
  );
}

export function readDefinition(page: Pick<AppPage, "definition" | "operations" | "params">) {
  const { data, layout } = pageDefinition.parse(page.definition);
  const declared = new Set(page.operations);
  for (const { operation } of Object.values(data)) {
    if (!declared.has(operation)) {
      throw new TypeError(`The manifest does not declare the operation ${operation}`);
    }
  }

  return layout.map((item) => {
    const name = item.data?.slice("$data.".length);
    const source = name === undefined ? undefined : data[name];
    if (name !== undefined && !source) {
      throw new TypeError(`Unknown data source: ${name}`);
    }

    return { ...item, props: withParameters(item.props, page.params), source };
  });
}
