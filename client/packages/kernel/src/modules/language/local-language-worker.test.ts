import { expect, test, vi } from "vitest";
import { LocalLanguageWorker } from "./local-language-worker";

function createTestWorker(shouldReady: () => boolean = () => true) {
  const ports = new Map<string, MessagePort>();

  const worker = Object.assign(new EventTarget(), {
    postMessage(message: { kind: string; id: string }, transfer?: Transferable[]) {
      if (message.kind === "open") {
        const port = transfer?.[0];
        if (!(port instanceof MessagePort)) {
          throw new TypeError("Expected a language session port");
        }

        ports.set(message.id, port);
        port.start();
        if (shouldReady()) {
          port.postMessage("ready");
        }
      } else {
        ports.get(message.id)?.close();
        ports.delete(message.id);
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

test("bounds undelivered child messages independently for each connection", async () => {
  const { worker, ports } = createTestWorker();
  const owner = new LocalLanguageWorker(() => worker as unknown as Worker);
  const first = owner.connect();
  const second = owner.connect();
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

    peer?.postMessage("consumed");
    peer?.postMessage(reply);
    await expect(other.receive(signal)).resolves.toEqual(reply);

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
});

test("opens distinct UUID sessions without the secure-context randomUUID API", async () => {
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
});

test("isolates a startup timeout from another connection's ready session", async () => {
  let opened = 0;
  const { worker, ports } = createTestWorker(() => ++opened !== 2);
  const owner = new LocalLanguageWorker(() => worker as unknown as Worker);
  const first = owner.connect();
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
    ports.get(firstId)?.postMessage("consumed");
    ports.get(firstId)?.postMessage(reply);
    await expect(session.receive(signal)).resolves.toEqual(reply);

    const recoveredId = await second.open(signal);

    expect(second.session(recoveredId)).toBeDefined();
  } finally {
    vi.useRealTimers();
    first.close();
    second.close();
    worker.terminate();
  }
});
