import { languageMessage, type LanguageMessage } from "@taskmigo/protocol";

const CONNECTION_SESSION_LIMIT = 4;
const WORKER_SESSION_LIMIT = 16;
const MESSAGE_QUEUE_LIMIT = 16;
const POLL_TIMEOUT_MS = 2500;
const STARTUP_TIMEOUT_MS = 3000;
const CONSUMPTION_TIMEOUT_MS = 3000;

// Unlike randomUUID, getRandomValues is available in non-secure Worker contexts.
function createSessionId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const view = new DataView(bytes.buffer);

  view.setUint8(6, (view.getUint8(6) & 15) | 0x40);
  view.setUint8(8, (view.getUint8(8) & 63) | 0x80);

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

type PendingRead = { resolve: (value: LanguageMessage | undefined) => void; reject: (reason: Error) => void };

class LocalSession {
  readonly #buffer: LanguageMessage[] = [];
  readonly #port: MessagePort;
  readonly #release: () => void;
  readonly #ready = Promise.withResolvers<void>();
  readonly #deadline: ReturnType<typeof setTimeout>;
  #pending: PendingRead | undefined;
  #unconsumed = 0;
  #consumptionDeadline: ReturnType<typeof setTimeout> | undefined;
  #closed = false;
  #initialized = false;

  constructor(port: MessagePort, release: () => void, startupFailed: () => void) {
    this.#port = port;
    this.#release = release;
    this.#deadline = setTimeout(startupFailed, STARTUP_TIMEOUT_MS);
    port.addEventListener("message", this.#onMessage);
    port.addEventListener("messageerror", this.#onError);
    port.start();
  }

  ready() {
    return this.#ready.promise;
  }

  readonly #onError = () => this.close();

  readonly #onMessage = ({ data }: MessageEvent<unknown>) => {
    if (!this.#initialized && data === "ready") {
      this.#initialized = true;
      clearTimeout(this.#deadline);
      this.#ready.resolve();

      return;
    }

    if (this.#initialized && data === "consumed") {
      if (this.#unconsumed === 0) {
        this.close();

        return;
      }
      this.#unconsumed--;
      this.#trackConsumption();

      return;
    }

    const parsed = languageMessage.safeParse(data);
    if (!this.#initialized || !parsed.success) {
      this.close();

      return;
    }
    if (this.#pending) {
      const pending = this.#pending;

      this.#pending = undefined;
      pending.resolve(parsed.data);

      return;
    }
    if (this.#buffer.length === MESSAGE_QUEUE_LIMIT) {
      this.close();

      return;
    }

    this.#buffer.push(parsed.data);
  };

  #trackConsumption() {
    clearTimeout(this.#consumptionDeadline);

    this.#consumptionDeadline =
      this.#unconsumed > 0 ? setTimeout(() => this.close(), CONSUMPTION_TIMEOUT_MS) : undefined;
  }

  send(message: LanguageMessage) {
    if (this.#closed) {
      throw new Error("Local language session is closed");
    }
    // Posting is not consumption. Bound outstanding messages even for callers that bypass the editor adapter.
    if (this.#unconsumed >= MESSAGE_QUEUE_LIMIT) {
      this.close();

      throw new Error("Local language send queue limit reached");
    }
    this.#unconsumed++;
    if (this.#unconsumed === 1) {
      this.#trackConsumption();
    }

    try {
      this.#port.postMessage(message);
    } catch (error) {
      this.close();
      throw error;
    }
  }

  async receive(signal: AbortSignal): Promise<LanguageMessage | undefined> {
    signal.throwIfAborted();
    if (this.#closed || this.#pending) {
      throw new Error("Local language session cannot receive a message");
    }

    const queued = this.#buffer.shift();
    if (queued) {
      return queued;
    }

    const read = Promise.withResolvers<LanguageMessage | undefined>();

    const timeout = setTimeout(() => {
      this.#pending = undefined;
      // The poll has no message when its wait expires.
      // eslint-disable-next-line unicorn/no-useless-undefined
      read.resolve(undefined);
    }, POLL_TIMEOUT_MS);

    const cancel = () => {
      this.#pending = undefined;
      read.reject(new Error("Local language receive cancelled"));
    };

    this.#pending = read;
    signal.addEventListener("abort", cancel, { once: true });
    try {
      return await read.promise;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
    }
  }

  close() {
    if (this.#closed) {
      return;
    }
    this.#closed = true;
    clearTimeout(this.#deadline);
    clearTimeout(this.#consumptionDeadline);
    this.#port.removeEventListener("message", this.#onMessage);
    this.#port.removeEventListener("messageerror", this.#onError);
    this.#port.close();
    this.#buffer.length = 0;

    const error = new Error("Local language session is closed");
    if (!this.#initialized) {
      this.#ready.reject(error);
    }
    this.#pending?.reject(error);
    this.#pending = undefined;
    this.#release();
  }
}

/** Kernel realm owns one lazy language Worker. The host supplies the bundled asset factory. */
export class LocalLanguageWorker {
  readonly #create: () => Worker;
  readonly #sessions = new Map<string, LocalSession>();
  #worker: Worker | undefined;

  constructor(create: () => Worker) {
    this.#create = create;
  }

  #getWorker() {
    if (this.#worker) {
      return this.#worker;
    }

    const worker = this.#create();

    const fail = (event: Event) => {
      event.preventDefault();
      this.#stop(worker);
    };

    worker.addEventListener("error", fail);
    worker.addEventListener("messageerror", fail);
    this.#worker = worker;

    return worker;
  }

  #stop(worker: Worker) {
    if (this.#worker !== worker) {
      return;
    }

    this.#worker = undefined;
    worker.terminate();
    for (const session of this.#sessions.values()) {
      session.close();
    }
  }

  /** Each SDK connection receives its own session lookup and teardown. */
  connect() {
    const sessions = new Map<string, LocalSession>();
    let closed = false;

    return {
      open: async (signal: AbortSignal) => {
        signal.throwIfAborted();
        if (closed || sessions.size >= CONNECTION_SESSION_LIMIT || this.#sessions.size >= WORKER_SESSION_LIMIT) {
          throw new Error("Local language session limit reached");
        }

        const id = createSessionId();
        const worker = this.#getWorker();
        const { port1, port2 } = new MessageChannel();

        const session = new LocalSession(
          port1,
          () => {
            sessions.delete(id);
            this.#sessions.delete(id);
            if (this.#worker === worker) {
              worker.postMessage({ kind: "dispose", id });
            }
          },
          () => {
            session.close();
            // Recycle a stalled child only if no other sessions depend on it.
            if (this.#sessions.size === 0) {
              this.#stop(worker);
            }
          },
        );

        const abort = () => session.close();

        sessions.set(id, session);
        this.#sessions.set(id, session);
        signal.addEventListener("abort", abort, { once: true });
        try {
          const ready = session.ready();
          try {
            worker.postMessage({ kind: "open", id }, [port2]);
          } catch {
            port2.close();
            session.close();
          }

          await ready;
          signal.throwIfAborted();

          return id;
        } finally {
          signal.removeEventListener("abort", abort);
        }
      },
      session: (id: string) => {
        const session = sessions.get(id);
        if (!session) {
          throw new Error("Unknown local language session");
        }

        return session;
      },
      dispose: (id: string) => sessions.get(id)?.close(),
      close: () => {
        closed = true;
        for (const session of sessions.values()) {
          session.close();
        }
      },
    };
  }
}
