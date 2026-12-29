/** A backend HTTP failure reported through the typed SDK, not a transport failure. */
export class SdkRequestError extends Error {
  constructor(
    readonly status: number,
    readonly requestId?: string,
  ) {
    super(status === 403 ? "You do not have access to this resource." : "Unable to load this resource. Try again.");
  }
}

/** An expired session leads to sign-in, so a form shows no error for it. */
export function isExpiredSession(error: unknown) {
  return error instanceof SdkRequestError && error.status === 401;
}

export type SdkResult<T> = { ok: true; value: T } | { ok: false; status: number; requestId?: string | undefined };

/** Preserve the host's status-based presentation and session recovery. */
export function unwrapSdkResult<T>(result: SdkResult<T>): T {
  if (!result.ok) {
    throw new SdkRequestError(result.status, result.requestId);
  }

  return result.value;
}

/** Whether the server refused the signed-in User, as opposed to failing to answer. */
export function isRefused(error: unknown) {
  return error instanceof SdkRequestError && error.status === 403;
}
