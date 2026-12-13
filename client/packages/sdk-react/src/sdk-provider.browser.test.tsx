import type { SdkClient } from "@taskmigo/sdk";
import { cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { SDKProvider, useSDK } from "./index";

afterEach(cleanup);

function createSdk() {
  return {
    runtime: { ping: vi.fn<SdkClient["runtime"]["ping"]>().mockResolvedValue("ready") },
    onTerminated: vi.fn<SdkClient["onTerminated"]>().mockReturnValue(() => {}),
    close: vi.fn<SdkClient["close"]>(),
  } satisfies SdkClient;
}

test("consumers use the host-owned SDK without managing its lifecycle", async () => {
  const sdk = createSdk();

  function Wrapper({ children }: { children: ReactNode }) {
    return <SDKProvider sdk={sdk}>{children}</SDKProvider>;
  }

  const first = renderHook(() => useSDK(), { wrapper: Wrapper, reactStrictMode: true });
  const second = renderHook(() => useSDK(), { wrapper: Wrapper, reactStrictMode: true });

  expect(first.result.current).toBe(sdk);
  expect(second.result.current).toBe(sdk);
  first.rerender();
  expect(first.result.current).toBe(sdk);
  first.unmount();
  second.unmount();

  const remounted = renderHook(() => useSDK(), { wrapper: Wrapper, reactStrictMode: true });

  expect(remounted.result.current).toBe(sdk);
  await expect(remounted.result.current.runtime.ping()).resolves.toBe("ready");
  remounted.unmount();
  expect(sdk.close).not.toHaveBeenCalled();
  expect(sdk.onTerminated).not.toHaveBeenCalled();
  expect(sdk.runtime.ping).toHaveBeenCalledTimes(1);
});

test("useSDK rejects a missing provider", () => {
  expect(() => renderHook(() => useSDK())).toThrow("useSDK must be used within SDKProvider");
});
