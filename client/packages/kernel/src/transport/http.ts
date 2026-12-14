// Cancellation is allowed before dispatch for every method, but only GET
// forwards its AbortSignal to an already-issued HTTP request.
export function fetchHttp(url: string, signal: AbortSignal, options: Omit<RequestInit, "signal"> & { method: string }) {
  signal.throwIfAborted();

  return fetch(url, {
    ...options,
    ...(options.method.toUpperCase() === "GET" ? { signal } : {}),
  });
}
