import {
  InvalidSessionError,
  SessionRenewalError,
  type AuthManager,
  type SessionReference,
} from "#/internal/server/auth/index.ts";
import type { CookieState } from "@taskmigo/foundation/state";
import type { NextRequest } from "next/server";

import {
  type BrowserApiAuthorization,
  BrowserApiAuthorizationUnavailableError,
  type BrowserApiAuthorizer,
} from "../proxy";

export class SessionBrowserApiAuthorizer implements BrowserApiAuthorizer {
  readonly #manager: Pick<AuthManager, "authorize">;
  readonly #sessions: Pick<CookieState<SessionReference>, "read">;

  constructor(manager: Pick<AuthManager, "authorize">, sessions: Pick<CookieState<SessionReference>, "read">) {
    this.#manager = manager;
    this.#sessions = sessions;
  }

  async authorize(request: NextRequest): Promise<BrowserApiAuthorization | undefined> {
    const reference = this.#sessions.read(request.cookies);
    if (!reference) {
      return;
    }

    try {
      const { accessToken } = await this.#manager.authorize(reference);

      return { accessToken };
    } catch (error) {
      if (error instanceof InvalidSessionError) {
        return;
      }
      if (error instanceof SessionRenewalError) {
        throw new BrowserApiAuthorizationUnavailableError({ cause: error });
      }
      throw error;
    }
  }
}
