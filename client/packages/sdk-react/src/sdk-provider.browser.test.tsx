import { createClient } from "@taskmigo/sdk";
import { cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test } from "vitest";
import { SDKProvider, useSDK } from "#/index.ts";
import { Browsers, Features } from "../../../test/tags";

const connections: (() => void)[] = [];

afterEach(() => {
  cleanup();
  for (const close of connections.splice(0)) {
    close();
  }
});

test(
  "consumers use the host-owned SDK without managing its lifecycle",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { port1, port2 } = new MessageChannel();
    const client = createClient(port1);
    const { sdk } = client;

    connections.push(client.close, () => port2.close());

    port2.addEventListener("message", (event: MessageEvent<{ id?: string; method: string }>) => {
      if (event.data.id) {
        port2.postMessage({
          jsonrpc: "2.0",
          id: event.data.id,
          result: "ready",
        });
      }
    });

    port2.start();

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
    expect(Object.hasOwn(sdk, "close")).toBe(false);
    expect(Object.hasOwn(sdk, "onTerminated")).toBe(false);
    await expect(sdk.runtime.ping()).resolves.toBe("ready");
    client.close();
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
  },
);

test("useSDK rejects a missing provider", { tags: [Features.Platform, Browsers.Fine] }, () => {
  expect(() => renderHook(() => useSDK())).toThrow("useSDK must be used within SDKProvider");
});
