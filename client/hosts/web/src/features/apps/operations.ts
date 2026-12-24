import { contracts, offsetPage, type MethodContract } from "@taskmigo/protocol";
import type { SdkClient } from "@taskmigo/sdk";
import { z } from "zod";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

type Page = z.infer<typeof offsetPage>;

const rows = z.object({
  data: z.array(z.record(z.string(), z.unknown())),
  meta: z.object({ pagination: z.object({ offset: z.object({ totalItems: z.number() }) }).optional() }),
});

const result = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), value: rows }),
  z.object({ ok: z.literal(false), status: z.number() }),
]);

function findContract(service: string, method: string): MethodContract | undefined {
  const services: Record<string, Record<string, MethodContract>> = contracts;

  return Object.hasOwn(services, service) && Object.hasOwn(services[service] ?? {}, method)
    ? services[service]?.[method]
    : undefined;
}

/** Finds an SDK operation that returns pages of rows. */
export function listOperation(name: string) {
  const [service = "", method = ""] = name.split(".");
  const contract = findContract(service, method);
  if (!contract?.input?.safeParse({ page: 1, pageSize: 1 }).success) {
    throw new TypeError(`${name} is not an operation that lists rows`);
  }

  return async (sdk: SdkClient, input: Page, signal: AbortSignal) => {
    // The contract above proves that the operation exists and accepts a page; its answer is checked below.
    const services = sdk as unknown as Record<
      string,
      Record<string, (value: Page, options: { signal: AbortSignal }) => Promise<unknown>>
    >;

    return unwrapSdkResult(result.parse(await services[service]?.[method]?.(input, { signal })));
  };
}
