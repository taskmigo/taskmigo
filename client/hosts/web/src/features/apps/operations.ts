import { contracts, offsetPage, type MethodContract } from "@taskmigo/protocol";
import type { SdkClient } from "@taskmigo/sdk";
import { z } from "zod";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

type Page = z.infer<typeof offsetPage>;
type Input = Readonly<Record<string, unknown>>;

const failure = z.object({ ok: z.literal(false), status: z.number() });

function answer<T extends z.ZodType>(value: T) {
  return z.discriminatedUnion("ok", [z.object({ ok: z.literal(true), value }), failure]);
}

const rows = answer(
  z.object({
    data: z.array(z.record(z.string(), z.unknown())),
    meta: z.object({ pagination: z.object({ offset: z.object({ totalItems: z.number() }) }).optional() }),
  }),
);

const single = answer(z.object({ data: z.record(z.string(), z.unknown()).optional() }));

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

/** Calls an operation whose existence `findContract` has proved. The caller checks the answer. */
async function call(sdk: SdkClient, name: string, input: Input, signal?: AbortSignal) {
  const [service = "", method = ""] = name.split(".");

  const services = sdk as unknown as Record<
    string,
    Record<string, (value: Input, options?: { signal: AbortSignal }) => Promise<unknown>>
  >;

  return services[service]?.[method]?.(input, signal && { signal });
}

/** Finds an SDK operation that returns pages of rows. */
export function listOperation(name: string) {
  if (!findContract(name).input?.safeParse({ page: 1, pageSize: 1 }).success) {
    throw new TypeError(`${name} is not an operation that lists rows`);
  }

  return async (sdk: SdkClient, input: Page, signal: AbortSignal) =>
    unwrapSdkResult(rows.parse(await call(sdk, name, input, signal)));
}

/** Finds an SDK operation that reads one record. */
export function recordOperation(name: string) {
  findContract(name);

  return async (sdk: SdkClient, input: Input, signal: AbortSignal) =>
    unwrapSdkResult(single.parse(await call(sdk, name, input, signal))).data ?? {};
}

/** Finds an SDK operation that changes something, and checks the names of the values that it gets. */
export function changeOperation(name: string, input: Input) {
  const schema = findContract(name).input;
  const known = new Set(schema instanceof z.ZodObject ? Object.keys(schema.shape) : []);
  const unknown = Object.keys(input).find((key) => !known.has(key));
  if (unknown !== undefined) {
    throw new TypeError(`${name} does not accept ${unknown}`);
  }

  return async (sdk: SdkClient, values: Input) => unwrapSdkResult(single.parse(await call(sdk, name, values))).data;
}
