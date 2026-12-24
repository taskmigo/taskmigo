import { contracts, type MethodContract } from "@taskmigo/protocol";
import type { SdkClient } from "@taskmigo/sdk";
import { z } from "zod";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { readPath } from "./references.ts";

type Input = Readonly<Record<string, unknown>>;
export type AppRecord = Readonly<Record<string, unknown>>;

const answer = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    value: z.looseObject({
      data: z.unknown().optional(),
      meta: z
        .object({
          pagination: z
            .object({ offset: z.object({ totalItems: z.number(), totalPages: z.number().optional() }).nullish() })
            .nullish(),
        })
        .optional(),
    }),
  }),
  z.object({ ok: z.literal(false), status: z.number() }),
]);

const rows = z.array(z.record(z.string(), z.unknown()));
const single = z.record(z.string(), z.unknown());

function findContract(name: string): MethodContract {
  const [service = "", method = ""] = name.split(".");
  const services: Record<string, Record<string, MethodContract>> = contracts;
  const methods = Object.hasOwn(services, service) ? services[service] : undefined;
  const contract = methods && Object.hasOwn(methods, method) ? methods[method] : undefined;
  if (!contract) {
    throw new TypeError(`Unknown operation: ${name}`);
  }

  return contract;
}

/** Refuses an operation that does not exist, or one that does not accept a value with one of these names. */
export function checkOperation(name: string, inputNames: readonly string[] = []) {
  const schema = findContract(name).input;
  const known = new Set(schema instanceof z.ZodObject ? Object.keys(schema.shape) : []);
  const unknown = inputNames.find((key) => !known.has(key));
  if (unknown !== undefined) {
    throw new TypeError(`${name} does not accept ${unknown}`);
  }
}

/** The names that the input of an operation cannot leave out. */
export function neededInput(name: string): ReadonlySet<string> {
  const schema = findContract(name).input;
  const shape = schema instanceof z.ZodObject ? Object.entries(schema.shape as Record<string, z.ZodType>) : [];

  return new Set(
    shape.filter(([, value]) => !(value instanceof z.ZodOptional || value instanceof z.ZodDefault)).map(([key]) => key),
  );
}

/** Refuses an operation that does not return pages of rows. */
export function checkPagedOperation(name: string, inputNames: readonly string[] = []) {
  checkOperation(name, ["page", "pageSize", ...inputNames]);
}

/** Calls an SDK operation by its name. The answer has at least the shape that every operation shares. */
export async function callOperation(sdk: SdkClient, name: string, input: Input = {}, signal?: AbortSignal) {
  const [service = "", method = ""] = name.split(".");
  const options = signal && { signal };

  const services = sdk as unknown as Record<string, Record<string, (...values: unknown[]) => Promise<unknown>>>;
  const run = services[service]?.[method];
  // An operation without input takes the options first.
  const result = await (findContract(name).input ? run?.(input, options) : run?.(options));

  const value = unwrapSdkResult(answer.parse(result));

  // Some operations answer with the record itself.
  return { data: Object.hasOwn(value, "data") ? value.data : value, meta: value.meta };
}

/** Reads rows, which are the data itself or lie at a path inside it. */
export async function readRows(
  sdk: SdkClient,
  { operation, input, path }: { operation: string; input?: Input | undefined; path?: string | undefined },
  signal: AbortSignal | undefined,
) {
  const { data, meta } = await callOperation(sdk, operation, input, signal);
  const offset = meta?.pagination?.offset;

  return {
    rows: rows.parse(path === undefined ? data : readPath(data, path)),
    totalItems: offset?.totalItems,
    totalPages: offset?.totalPages,
  };
}

/** Reads one record. */
export async function readRecord(sdk: SdkClient, operation: string, input: Input | undefined, signal: AbortSignal) {
  const { data } = await callOperation(sdk, operation, input, signal);

  return single.parse(data);
}
