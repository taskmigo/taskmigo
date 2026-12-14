import { useSDK } from "@taskmigo/sdk-react";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SdkConnectionProvider } from "./SdkConnectionProvider";
import { createHostConnection } from "./connection";

afterEach(cleanup);

test("host connection is absent before subscription", () => {
  const host = createHostConnection();

  expect(host.getServerSnapshot()).toBeUndefined();
  expect(host.getSnapshot()).toBeUndefined();
});

test("authenticated host retains the SDK across rerenders and closes it at unmount", async () => {
  const hook = renderHook(() => useSDK(), { wrapper: SdkConnectionProvider, reactStrictMode: true });

  await waitFor(() => expect(hook.result.current?.runtime).toBeDefined());

  const sdk = hook.result.current;

  await expect(sdk.runtime.ping()).resolves.toBe("ready");
  hook.rerender();
  expect(hook.result.current).toBe(sdk);
  hook.unmount();
  await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
});
