/** Host-only control channel; business messages use Protocol over the transferred port. */
export type WorkerControlMessage =
  | { readonly kind: "kernel.connect"; readonly id: number }
  | { readonly kind: "kernel.disconnect"; readonly id: number };

/** Validate untrusted structured-clone input before attaching or closing a port. */
export function isWorkerControlMessage(value: unknown): value is WorkerControlMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    (value.kind === "kernel.connect" || value.kind === "kernel.disconnect") &&
    "id" in value &&
    typeof value.id === "number" &&
    Number.isSafeInteger(value.id) &&
    value.id > 0
  );
}
