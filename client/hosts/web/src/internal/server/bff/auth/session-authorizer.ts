import {
  InvalidSessionError,
  SessionRenewalError,
  type AuthManager,
  type BrowserSessions,
  type Session,
} from "#/internal/server/auth/index.ts";
import type { CookieReader } from "@taskmigo/foundation/state";
import type { NextRequest, NextResponse } from "next/server";

import {
  type BrowserApiAuthorization,
  BrowserApiAuthorizationUnavailableError,
  type BrowserApiAuthorizer,
} from "../proxy";

type SessionStore = Pick<BrowserSessions, "read" | "renew" | "clear">;

class SessionBrowserApiAuthorization implements BrowserApiAuthorization {
  readonly accessToken: string;
  readonly #previousSession: Session;
  readonly #currentSession: Session;
  readonly #sessions: SessionStore;
  readonly #requestCookies: CookieReader;

  constructor(
    accessToken: string,
    previousSession: Session,
    currentSession: Session,
    sessions: SessionStore,
    requestCookies: CookieReader,
  ) {
    this.accessToken = accessToken;
    this.#previousSession = previousSession;
    this.#currentSession = currentSession;
    this.#sessions = sessions;
    this.#requestCookies = requestCookies;
  }

  persist(response: NextResponse): void {
    if (this.#currentSession !== this.#previousSession) {
      this.#sessions.renew(response.cookies, this.#requestCookies, this.#currentSession);
    }
  }
}

export class SessionBrowserApiAuthorizer implements BrowserApiAuthorizer {
  readonly #manager: Pick<AuthManager, "authorize">;
  readonly #sessions: SessionStore;

  constructor(manager: Pick<AuthManager, "authorize">, sessions: SessionStore) {
    this.#manager = manager;
    this.#sessions = sessions;
  }

  async authorize(request: NextRequest): Promise<BrowserApiAuthorization | undefined> {
    const previousSession = this.#sessions.read(request.cookies);
    if (!previousSession) {
      return;
    }

    try {
      const authorized = await this.#manager.authorize(previousSession);

      return new SessionBrowserApiAuthorization(
        authorized.accessToken,
        previousSession,
        authorized.session,
        this.#sessions,
        request.cookies,
      );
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

  clear(response: NextResponse): void {
    this.#sessions.clear(response.cookies);
  }
}
