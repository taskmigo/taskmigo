import { expect, test } from "vitest";
import type { SdkClient } from "@taskmigo/sdk";
import { LocalLanguageClient } from "#/internal/runtime/language/local-language-client.ts";
import { connectWorker, createKernelWorker } from "./worker-connection";
import { Browsers, Features } from "../../../../../../test/tags";

function connect(worker: Worker) {
  const ready = Promise.withResolvers<SdkClient>();
  const transport = connectWorker(worker, ready.resolve, () => ready.reject(new Error("Kernel connection failed")));

  return { sdk: ready.promise, close: transport.close };
}

test(
  "a production Kernel connection mediates LSP sessions on a nested module Worker",
  { tags: [Features.Authentication, Browsers.Fine], timeout: 20_000 },
  async () => {
    const parent = createKernelWorker();
    const first = connect(parent);
    const second = connect(parent);
    const malformed = "/*🐱*/ object.estimate === 5";
    type Report = Parameters<Parameters<typeof LocalLanguageClient.open>[1]>[0];
    const firstReport = Promise.withResolvers<Report>();
    const secondReport = Promise.withResolvers<Report>();

    try {
      const [a, b] = await Promise.all([first.sdk, second.sdk]);

      const [draft, other] = await Promise.all([
        LocalLanguageClient.open(a.language, firstReport.resolve, () =>
          firstReport.reject(new Error("Language failed")),
        ),
        LocalLanguageClient.open(b.language, secondReport.resolve, () =>
          secondReport.reject(new Error("Language failed")),
        ),
      ]);

      draft.update(malformed);

      other.update("object.est", {
        revision: "a".repeat(64),
        fields: [
          {
            path: "estimate",
            reference: "object.estimate",
            valueType: "NUMBER",
            nullable: true,
            sortable: true,
            operators: [">="],
          },
        ],
      });

      await expect(firstReport.promise).resolves.toMatchObject({
        source: malformed,
        entries: expect.arrayContaining([{ from: 25, to: 26, message: expect.any(String), severity: "error" }]),
      });

      await expect(secondReport.promise).resolves.toMatchObject({ source: "object.est" });

      first.close();

      await expect(b.runtime.ping()).resolves.toBe("ready");

      await expect(other.complete("object.est", 10, new AbortController().signal)).resolves.toEqual([
        { label: "object.estimate", detail: "NUMBER", insertText: "object.estimate", start: 0, end: 10 },
      ]);

      draft.close();
      other.close();
    } finally {
      first.close();
      second.close();
      parent.terminate();
    }
  },
);

test(
  "real child sessions enforce connection limits, isolation and release",
  { tags: [Features.Authentication, Browsers.Fine], timeout: 20_000 },
  async () => {
    const parent = createKernelWorker();
    const first = connect(parent);
    const second = connect(parent);

    try {
      const [a, b] = await Promise.all([first.sdk, second.sdk]);
      const sessions = await Promise.all(Array.from({ length: 4 }, () => a.language.openLocalSession()));
      const [owned] = sessions;

      expect(owned).toBeDefined();
      if (!owned) {
        throw new Error("No session opened");
      }

      await expect(a.language.openLocalSession()).rejects.toMatchObject({ code: "INTERNAL_ERROR" });

      await expect(
        b.language.sendLocalMessage({ ...owned, message: { jsonrpc: "2.0", method: "initialized" } }),
      ).rejects.toMatchObject({ code: "INTERNAL_ERROR" });

      await a.language.disposeLocalSession(owned);
      const fresh = await a.language.openLocalSession();

      expect(fresh.session).not.toBe(owned.session);
      first.close();
      const isolated = await b.language.openLocalSession();

      await expect(b.language.disposeLocalSession(isolated)).resolves.toBeUndefined();
    } finally {
      first.close();
      second.close();
      parent.terminate();
    }
  },
);
