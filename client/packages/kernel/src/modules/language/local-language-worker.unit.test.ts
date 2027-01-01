import { expect, test, vi } from "vitest";
import { LocalLanguageWorker } from "./local-language-worker";
import { Features } from "../../../../../test/tags";

function createTestWorker(shouldReady: () => boolean = () => true) {
  const ports = new Map<string, MessagePort>();

  const worker = Object.assign(new EventTarget(), {
    postMessage(message: { method: string; params: { id: string } }, transfer?: Transferable[]) {
      if (message.method === "language.open") {
        const port = transfer?.[0];
        if (!(port instanceof MessagePort)) {
          throw new TypeError("Expected a language session port");
        }

        ports.set(message.params.id, port);
        port.start();
        if (shouldReady()) {
          port.postMessage({ jsonrpc: "2.0", method: "language.ready" });
        }
      } else {
        ports.get(message.params.id)?.close();
        ports.delete(message.params.id);
      }
    },
    terminate() {
      for (const port of ports.values()) {
        port.close();
      }
      ports.clear();
    },
  });

  return { worker, ports };
}

test(
  "bounds undelivered child messages independently for each connection",
  { tags: [Features.Access, Features.Search] },
  async () => {
    const { worker, ports } = createTestWorker();
    const owner = new LocalLanguageWorker(() => worker as unknown as Worker);
    const first = owner.connect();
    const received = Promise.withResolvers<unknown>();
    const second = owner.connect((_, message) => received.resolve(message));
    const signal = new AbortController().signal;
    const message = { jsonrpc: "2.0", method: "initialized" } as const;

    try {
      const [firstId, secondId] = await Promise.all([first.open(signal), second.open(signal)]);
      const busy = first.session(firstId);
      const other = second.session(secondId);

      for (let index = 0; index < 16; index++) {
        busy.send(message);
      }

      expect(() => busy.send(message)).toThrow("Local language send queue limit reached");
      expect(() => first.session(firstId)).toThrow("Unknown local language session");

      other.send(message);
      const peer = ports.get(secondId);
      const reply = { jsonrpc: "2.0", method: "test/notification" } as const;

      peer?.postMessage({ jsonrpc: "2.0", method: "language.consumed" });
      peer?.postMessage(reply);
      await expect(received.promise).resolves.toEqual(reply);

      // The acknowledgement restores the credit without releasing another session's backlog.
      for (let index = 0; index < 16; index++) {
        other.send(message);
      }
      expect(() => other.send(message)).toThrow("Local language send queue limit reached");
    } finally {
      first.close();
      second.close();
      worker.terminate();
    }
  },
);

test(
  "opens distinct UUID sessions without the secure-context randomUUID API",
  { tags: [Features.Access, Features.Search] },
  async () => {
    const { worker } = createTestWorker();
    const owner = new LocalLanguageWorker(() => worker as unknown as Worker);
    const connection = owner.connect();
    const signal = new AbortController().signal;

    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    try {
      const first = await connection.open(signal);
      const second = await connection.open(signal);
      const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

      expect(first).toMatch(uuid);
      expect(second).toMatch(uuid);
      expect(first).not.toBe(second);
    } finally {
      connection.close();
      worker.terminate();
      vi.unstubAllGlobals();
    }
  },
);

test(
  "isolates a startup timeout from another connection's ready session",
  { tags: [Features.Access, Features.Search] },
  async () => {
    let opened = 0;
    const { worker, ports } = createTestWorker(() => ++opened !== 2);
    const owner = new LocalLanguageWorker(() => worker as unknown as Worker);
    const received = Promise.withResolvers<unknown>();
    const first = owner.connect((_, message) => received.resolve(message));
    const second = owner.connect();
    const signal = new AbortController().signal;
    const reply = { jsonrpc: "2.0", method: "test/notification" } as const;

    try {
      const firstId = await first.open(signal);

      vi.useFakeTimers();
      const stalled = expect(second.open(signal)).rejects.toThrow("Local language session is closed");

      await vi.advanceTimersByTimeAsync(3000);
      await stalled;
      vi.useRealTimers();

      const session = first.session(firstId);

      session.send({ jsonrpc: "2.0", method: "initialized" });
      ports.get(firstId)?.postMessage({ jsonrpc: "2.0", method: "language.consumed" });
      ports.get(firstId)?.postMessage(reply);
      await expect(received.promise).resolves.toEqual(reply);

      const recoveredId = await second.open(signal);

      expect(second.session(recoveredId)).toBeDefined();
    } finally {
      vi.useRealTimers();
      first.close();
      second.close();
      worker.terminate();
    }
  },
);

test(
  "a slow subscriber loses only its own session after sixteen outstanding pushes",
  { tags: [Features.Access, Features.Search] },
  async () => {
    const { worker, ports } = createTestWorker();
    const owner = new LocalLanguageWorker(() => worker as unknown as Worker);
    const events: unknown[] = [];
    const closed = Promise.withResolvers<void>();

    const connection = owner.connect((_, message) => {
      if (message) {
        events.push(message);
      } else {
        closed.resolve();
      }
    });

    const signal = new AbortController().signal;
    try {
      const id = await connection.open(signal);
      const other = await connection.open(signal);
      const peer = ports.get(id);
      for (let index = 0; index < 17; index++) {
        peer?.postMessage({ jsonrpc: "2.0", id: index, result: index });
      }
      await closed.promise;
      expect(events).toEqual(Array.from({ length: 16 }, (_, index) => ({ jsonrpc: "2.0", id: index, result: index })));
      expect(() => connection.session(id)).toThrow("Unknown local language session");
      expect(connection.session(other)).toBeDefined();
    } finally {
      connection.close();
      worker.terminate();
    }
  },
);

test(
  "worker failure closes subscriptions and a later session uses a fresh child",
  { tags: [Features.Access, Features.Search] },
  async () => {
    const first = createTestWorker();
    const second = createTestWorker();
    const create = vi.fn().mockReturnValueOnce(first.worker).mockReturnValueOnce(second.worker);
    const owner = new LocalLanguageWorker(create);
    const notify = vi.fn();
    const connection = owner.connect(notify);
    const signal = new AbortController().signal;
    try {
      const id = await connection.open(signal);
      first.worker.dispatchEvent(new Event("error"));
      expect(notify).toHaveBeenCalledOnce();
      expect(notify.mock.calls[0]?.[0]).toBe(id);
      expect(notify.mock.calls[0]?.[1]).toBeNull();
      const fresh = await connection.open(signal);
      expect(second.ports.has(fresh)).toBe(true);
    } finally {
      connection.close();
      second.worker.terminate();
    }
  },
);
