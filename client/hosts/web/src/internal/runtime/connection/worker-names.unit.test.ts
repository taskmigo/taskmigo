import { expect, test, vi } from "vitest";
import { createKernelWorker } from "#/internal/runtime/connection/worker-connection.ts";
import { Features } from "../../../../../../test/tags";

const captureLanguageFactory = vi.fn<(create: () => Worker) => void>();

vi.mock("@taskmigo/kernel", () => ({
  attachKernel: vi.fn(),
  LocalLanguageWorker: class {
    constructor(create: () => Worker) {
      captureLanguageFactory(create);
    }
  },
}));

test(
  "assigns purpose-based names to the Kernel and nested Language Workers",
  { tags: [Features.Authentication] },
  async () => {
    const construct = vi.fn(function WorkerMock() {
      // The constructor spy records the actual options supplied by each factory.
    });

    vi.stubGlobal("Worker", construct);
    vi.stubGlobal("addEventListener", vi.fn());
    try {
      createKernelWorker();
      await import("#/internal/runtime/connection/kernel.worker.ts");

      expect(captureLanguageFactory).toHaveBeenCalledOnce();
      const createLanguageWorker = captureLanguageFactory.mock.calls[0]?.[0];

      if (!createLanguageWorker) {
        throw new Error("Expected a Language Worker factory");
      }
      createLanguageWorker();

      expect(construct).toHaveBeenCalledTimes(2);
      expect(construct).toHaveBeenNthCalledWith(1, expect.any(URL), { type: "module", name: "Kernel" });
      expect(construct).toHaveBeenNthCalledWith(2, expect.any(URL), { type: "module", name: "Language" });
    } finally {
      vi.unstubAllGlobals();
    }
  },
);
