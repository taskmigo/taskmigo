import type { SdkClient } from "@taskmigo/sdk";
import { useSDK } from "@taskmigo/sdk-react";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { SdkConnectionProvider } from "./SdkConnectionProvider";
import { createHostConnection } from "./connection";
import { connectWorker, createKernelWorker } from "./worker-connection";

afterEach(cleanup);

test("host connection is absent before subscription", () => {
  const host = createHostConnection();

  expect(host.getServerSnapshot()).toEqual({ status: "connecting" });
  expect(host.getSnapshot()).toBe(host.getServerSnapshot());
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

test("host closes before worker readiness without publishing a stale SDK", async () => {
  const host = createHostConnection();
  const unsubscribe = host.subscribe(() => {});

  host.close();
  unsubscribe();
  const second = host.subscribe(() => {});

  try {
    await waitFor(() => expect(host.getSnapshot().status).toBe("ready"));
    const snapshot = host.getSnapshot();

    if (snapshot.status !== "ready") {
      throw new Error("Expected a ready SDK");
    }
    await expect(snapshot.sdk.runtime.ping()).resolves.toBe("ready");
  } finally {
    second();
  }
  expect(host.getSnapshot().status).toBe("connecting");
});

test("worker failure closes pending requests and reports termination", async () => {
  const worker = createKernelWorker();
  const onReady = vi.fn<(sdk: SdkClient) => void>();
  const onFailure = vi.fn();
  const connection = connectWorker(worker, onReady, onFailure);

  try {
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    const sdk = onReady.mock.calls[0]?.[0];

    if (!sdk) {
      throw new Error("Expected a ready SDK");
    }
    const pending = sdk.runtime.ping();
    const rejected = expect(pending).rejects.toMatchObject({ code: "CLOSED" });

    worker.dispatchEvent(new Event("error"));
    await rejected;
    expect(onFailure).toHaveBeenCalledOnce();
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
  } finally {
    connection.close();
  }
});

test("worker startup failure cannot publish an SDK", () => {
  const worker = createKernelWorker();
  const onReady = vi.fn();
  const onFailure = vi.fn();
  const connection = connectWorker(worker, onReady, onFailure);

  try {
    worker.dispatchEvent(new Event("error"));
    expect(onFailure).toHaveBeenCalledOnce();
    expect(onReady).not.toHaveBeenCalled();
  } finally {
    connection.close();
  }
});

test("independent host runtimes do not share an SDK or shutdown", async () => {
  const first = createHostConnection();
  const second = createHostConnection();
  const unsubscribeFirst = first.subscribe(() => {});
  const unsubscribeSecond = second.subscribe(() => {});

  try {
    await waitFor(() => {
      expect(first.getSnapshot().status).toBe("ready");
      expect(second.getSnapshot().status).toBe("ready");
    });

    const a = first.getSnapshot();
    const b = second.getSnapshot();

    if (a.status !== "ready" || b.status !== "ready") {
      throw new Error("Expected two ready SDKs");
    }
    expect(a.sdk).not.toBe(b.sdk);
    first.close();
    expect(first.getSnapshot()).toBe(a);
    await expect(a.sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
    await expect(b.sdk.runtime.ping()).resolves.toBe("ready");

    const controller = new AbortController();
    const request = b.sdk.runtime.ping({ signal: controller.signal });
    const aborted = expect(request).rejects.toMatchObject({ name: "AbortError" });

    controller.abort();
    await aborted;
    await expect(b.sdk.runtime.ping()).resolves.toBe("ready");
  } finally {
    unsubscribeFirst();
    unsubscribeSecond();
  }
});

test("graceful worker shutdown acknowledges cleanup without forced termination", async () => {
  const worker = createKernelWorker();
  const terminate = vi.spyOn(worker, "terminate");
  const onReady = vi.fn<(sdk: SdkClient) => void>();
  const onFailure = vi.fn();
  const acknowledge = vi.fn();

  worker.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.data === "kernel.closed") {
      acknowledge();
    }
  });

  const connection = connectWorker(worker, onReady, onFailure);

  try {
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    const sdk = onReady.mock.calls[0]?.[0];

    if (!sdk) {
      throw new Error("Expected a ready SDK");
    }
    const pending = sdk.runtime.ping();
    const rejected = expect(pending).rejects.toMatchObject({ code: "CLOSED" });

    connection.close();
    connection.close();
    await rejected;
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
    await waitFor(() => expect(acknowledge).toHaveBeenCalledOnce());
    expect(terminate).not.toHaveBeenCalled();
    expect(onFailure).not.toHaveBeenCalled();
  } finally {
    connection.close();
    worker.terminate();
  }
});

test("unacknowledged shutdown forces worker termination", async () => {
  const worker = createKernelWorker();
  const terminate = vi.spyOn(worker, "terminate");
  const onReady = vi.fn();
  const onFailure = vi.fn();
  const connection = connectWorker(worker, onReady, onFailure);

  try {
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    vi.spyOn(worker, "postMessage").mockImplementation(() => {});
    connection.close();
    expect(terminate).not.toHaveBeenCalled();
    await waitFor(() => expect(terminate).toHaveBeenCalledOnce(), { timeout: 3000 });
    expect(onFailure).not.toHaveBeenCalled();
  } finally {
    connection.close();
    worker.terminate();
  }
});
