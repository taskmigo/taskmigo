import type { SdkClient } from "@taskmigo/sdk";
import { useSDK } from "@taskmigo/sdk-react";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, onTestFailed, test, vi } from "vitest";
import { SdkConnectionProvider, SdkReady } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { createHostConnection } from "#/internal/runtime/connection/connection.ts";
import { getDocumentWorker } from "#/internal/runtime/connection/document-worker.ts";
import { connectWorker, createKernelWorker } from "#/internal/runtime/connection/worker-connection.ts";
import { Browsers, Features } from "../../../../../../test/tags";

let coldStartMs: number | undefined;

/** Environment evidence for taskmigo/taskmigo#543, printed only when a test in this file fails. */
function describeEnvironment() {
  const navigationType = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)
    ?.type;

  const slowest = performance
    .getEntriesByType("resource")
    .toSorted((a, b) => b.duration - a.duration)
    .slice(0, 8)
    .map((entry) => `${Math.round(entry.duration)}ms @${Math.round(entry.startTime)} ${entry.name}`);

  return JSON.stringify(
    {
      userAgent: navigator.userAgent,
      hardwareConcurrency: navigator.hardwareConcurrency,
      visibility: document.visibilityState,
      pageAgeMs: Math.round(performance.now()),
      navigationType,
      workerColdStartMs: coldStartMs,
      slowestDocumentResources: slowest,
    },
    undefined,
    2,
  );
}

beforeEach(() => {
  onTestFailed(() => {
    console.error(`Worker diagnostics (taskmigo/taskmigo#543):\n${describeEnvironment()}`);
  });
});

/**
 * The dev server transforms and serves the Worker's module graph on first use, and Firefox loads it with
 * the other browser projects and parallel files contending for that server. Pay that one-time cost here,
 * with its own diagnosable failure, so each test's 1000 ms assertions measure Worker behaviour and not
 * dev-server contention. A Worker that never starts still fails this hook; no test is retried.
 */
beforeAll(async () => {
  const started = performance.now();
  const worker = getDocumentWorker();

  const ready = Promise.withResolvers<void>();

  const connection = connectWorker(
    worker,
    () => ready.resolve(),
    () => ready.reject(new Error("Kernel Worker failed to start")),
  );

  const timer = setTimeout(
    () => ready.reject(new Error("Kernel Worker did not publish its SDK within 30000 ms")),
    30_000,
  );

  try {
    await ready.promise;
    coldStartMs = Math.round(performance.now() - started);
    console.info(`kernel Worker cold start: ${coldStartMs} ms`);
  } finally {
    clearTimeout(timer);
    connection.close();
    // The document owns this Worker. Keep the warmed module graph for the first host mount.
  }
}, 35_000);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("host connection is absent before subscription", { tags: [Features.Authentication, Browsers.Fine] }, () => {
  const host = createHostConnection();

  expect(host.getServerSnapshot()).toEqual({ status: "connecting", stage: "worker" });
  expect(host.getSnapshot()).toBe(host.getServerSnapshot());
});

test(
  "[#543] authenticated host retains the SDK across rerenders and closes it at unmount",
  { tags: [Features.Authentication, Browsers.Fine] },
  async () => {
    const hook = renderHook(() => useSDK(), {
      wrapper: ({ children }) => (
        <IntlTestProvider>
          <SdkConnectionProvider>
            <SdkReady>{children}</SdkReady>
          </SdkConnectionProvider>
        </IntlTestProvider>
      ),
      reactStrictMode: true,
    });

    await waitFor(() => expect(hook.result.current?.runtime).toBeDefined());

    const sdk = hook.result.current;

    await expect(sdk.runtime.ping()).resolves.toBe("ready");
    hook.rerender();
    expect(hook.result.current).toBe(sdk);
    hook.unmount();
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
  },
);

test(
  "host reports the Kernel stage once the Worker has attached the connection",
  { tags: [Features.Authentication, Browsers.Fine] },
  async () => {
    const host = createHostConnection();
    const seen: unknown[] = [host.getSnapshot()];
    const unsubscribe = host.subscribe(() => seen.push(host.getSnapshot()));

    try {
      await waitFor(() => expect(host.getSnapshot().status).toBe("ready"));

      expect(seen).toEqual([
        { status: "connecting", stage: "worker" },
        { status: "connecting", stage: "kernel" },
        host.getSnapshot(),
      ]);
    } finally {
      unsubscribe();
    }
  },
);

test(
  "host closes before worker readiness without publishing a stale SDK",
  { tags: [Features.Authentication, Browsers.Fine] },
  async () => {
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
  },
);

test(
  "worker failure closes pending requests and reports termination",
  { tags: [Features.Authentication, Browsers.Fine], meta: { testcase: ["WORKSPACE-TC-0077:eR90cYzA"] } },
  async () => {
    const worker = createKernelWorker();
    const ready = Promise.withResolvers<SdkClient>();
    const onReady = vi.fn(ready.resolve);
    const onFailure = vi.fn(() => ready.reject(new Error("Worker failed before the failure probe")));
    const connection = connectWorker(worker, onReady, onFailure);

    try {
      // This independent Worker loads its own graph. Wait for the actual readiness signal.
      const sdk = await ready.promise;

      expect(onReady).toHaveBeenCalledOnce();
      const pending = sdk.runtime.ping();
      const rejected = expect(pending).rejects.toMatchObject({ code: "CLOSED" });

      worker.dispatchEvent(new Event("error"));
      await rejected;
      expect(onFailure).toHaveBeenCalledOnce();
      await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
    } finally {
      connection.close();
      worker.terminate();
    }
  },
);

test("worker startup failure cannot publish an SDK", { tags: [Features.Authentication, Browsers.Fine] }, () => {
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
    worker.terminate();
  }
});

test(
  "connections in one document share the Worker but not the SDK or cancellation",
  { tags: [Features.Authentication, Browsers.Fine] },
  async () => {
    const worker = getDocumentWorker();
    const terminate = vi.spyOn(worker, "terminate");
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
      expect(getDocumentWorker()).toBe(worker);
      expect(terminate).not.toHaveBeenCalled();
    } finally {
      unsubscribeFirst();
      unsubscribeSecond();
    }
  },
);

test(
  "disconnect and reconnect retain the same document Worker",
  { tags: [Features.Authentication, Browsers.Fine] },
  async () => {
    const worker = getDocumentWorker();
    const terminate = vi.spyOn(worker, "terminate");
    const host = createHostConnection();
    const first = host.subscribe(() => {});

    let previous: SdkClient | undefined;

    try {
      await waitFor(() => expect(host.getSnapshot().status).toBe("ready"));

      const a = host.getSnapshot();

      if (a.status !== "ready") {
        throw new Error("Expected a ready SDK");
      }
      previous = a.sdk;
      const pending = previous.runtime.ping();
      const rejected = expect(pending).rejects.toMatchObject({ code: "CLOSED" });

      host.close();
      host.close();
      await rejected;
    } finally {
      first();
    }
    const second = host.subscribe(() => {});

    try {
      await waitFor(() => expect(host.getSnapshot().status).toBe("ready"));

      const b = host.getSnapshot();

      if (b.status !== "ready") {
        throw new Error("Expected a fresh SDK");
      }
      expect(b.sdk).not.toBe(previous);
      await expect(previous?.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
      await expect(b.sdk.runtime.ping()).resolves.toBe("ready");
      expect(getDocumentWorker()).toBe(worker);
      expect(terminate).not.toHaveBeenCalled();
    } finally {
      second();
    }
  },
);

test(
  "a document Worker failure permits a later connection to create a replacement",
  {
    tags: [Features.Authentication, Browsers.Fine],
    timeout: 10_000,
    meta: { testcase: ["WORKSPACE-TC-0077:eR90cYzA"] },
  },
  async () => {
    const worker = getDocumentWorker();
    const terminate = vi.spyOn(worker, "terminate");
    const host = createHostConnection();
    const first = host.subscribe(() => {});

    try {
      await waitFor(() => expect(host.getSnapshot().status).toBe("ready"));

      worker.dispatchEvent(new Event("error"));
      expect(terminate).toHaveBeenCalledOnce();
      expect(host.getSnapshot().status).toBe("failed");
    } finally {
      first();
    }
    const second = host.subscribe(() => {});

    try {
      expect(getDocumentWorker()).not.toBe(worker);
      await waitFor(() => expect(host.getSnapshot().status).toBe("ready"), { timeout: 5000 });

      const snapshot = host.getSnapshot();

      if (snapshot.status !== "ready") {
        throw new Error("Expected a ready replacement SDK");
      }
      await expect(snapshot.sdk.runtime.ping()).resolves.toBe("ready");
    } finally {
      second();
    }
  },
);
