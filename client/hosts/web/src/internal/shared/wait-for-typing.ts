/** Resolves after a short pause in typing, so that only the last text is sent. Rejects when newer text aborts it. */
export async function waitForTyping(signal: AbortSignal) {
  signal.throwIfAborted();
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  const timer = globalThis.setTimeout(resolve, 220);
  const abort = () => reject(signal.reason);
  signal.addEventListener("abort", abort, { once: true });
  try {
    await promise;
  } finally {
    globalThis.clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}
