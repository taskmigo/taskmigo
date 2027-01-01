import type { OperationOptions, SdkClient } from "@taskmigo/sdk";
import { expectTypeOf, test } from "vitest";
import { useSDK } from "#/index.ts";
import { Features } from "../../../test/tags";

test("React adapter retains the exact SDK type", { tags: [Features.Platform] }, () => {
  expectTypeOf<ReturnType<typeof useSDK>>().toEqualTypeOf<SdkClient>();
  expectTypeOf<ReturnType<typeof useSDK>>().not.toBeAny();

  expectTypeOf<ReturnType<typeof useSDK>["runtime"]["ping"]>().toEqualTypeOf<
    (options?: OperationOptions) => Promise<"ready">
  >();
});

export function rejectInvalidReactCalls(sdk: ReturnType<typeof useSDK>) {
  // @ts-expect-error React consumers do not own connection lifecycle.
  sdk.close();
  // @ts-expect-error React consumers must not access undeclared operations.
  void sdk.runtime.unknown();
  // @ts-expect-error React consumers must use native cancellation signals.
  void sdk.runtime.ping({ signal: 123 });
}
