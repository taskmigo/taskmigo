import { systemClock, type Clock } from "@taskmigo/foundation/runtime";

import { AuthNavigation } from "./navigation";

export { AuthNavigation, type AuthNavigationOptions } from "./navigation";

export interface User {
  id: string;
  name?: string;
  /// The `locale` claim reported by the sign-in provider, if any.
  locale?: string;
}

export interface Session {
  user: User;
  expiresAt: number;
  authorizationState: string;
}

export interface AuthorizedSession {
  session: Session;
  accessToken: string;
}

export interface AuthorizationTransaction {
  state: string;
  returnTo: string;
}

export interface AuthorizationClient {
  begin(redirectUri: URL): Promise<{ redirectTo: URL; state: string }>;
  complete(callbackUrl: URL, state: string): Promise<Session>;
  renew(session: Session): Promise<Session>;
  getAccessToken(session: Session): string;
  end(session: Session, postLogoutRedirectUri: URL): Promise<URL>;
}

export interface AuthManager {
  beginSignIn(returnTo?: string | null): Promise<{ redirectTo: URL; transaction: AuthorizationTransaction }>;
  completeSignIn(
    callbackUrl: URL,
    transaction: AuthorizationTransaction,
  ): Promise<{ redirectTo: URL; session: Session }>;
  renew(session: Session): Promise<Session>;
  authorize(session: Session): Promise<AuthorizedSession>;
  signOut(session?: Session): Promise<URL>;
}

export interface AuthManagerOptions {
  refreshSkewMilliseconds: number;
  clock?: Clock;
}

// The auth manager is a process-wide singleton, but the framework may evaluate this module more than once (separate
// route bundles, hot reloads). A plain `instanceof` then fails across copies, so classification uses shared brands.
const SESSION_RENEWAL_BRAND = Symbol.for("taskmigo.auth.SessionRenewalError");
const INVALID_SESSION_BRAND = Symbol.for("taskmigo.auth.InvalidSessionError");

function hasBrand(value: unknown, brand: symbol): boolean {
  return typeof value === "object" && value !== null && Reflect.get(value, brand) === true;
}

export class SessionRenewalError extends Error {
  readonly [SESSION_RENEWAL_BRAND] = true;

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }

  static override [Symbol.hasInstance](value: unknown): boolean {
    return hasBrand(value, SESSION_RENEWAL_BRAND);
  }
}

export class InvalidSessionError extends SessionRenewalError {
  readonly [INVALID_SESSION_BRAND] = true;

  static override [Symbol.hasInstance](value: unknown): boolean {
    return hasBrand(value, INVALID_SESSION_BRAND);
  }
}

export class DefaultAuthManager implements AuthManager {
  readonly #renewals = new Map<string, Promise<Session>>();
  readonly #client: AuthorizationClient;
  readonly #navigation: AuthNavigation;
  readonly #refreshSkewMilliseconds: number;
  readonly #clock: Clock;

  constructor(client: AuthorizationClient, navigation: AuthNavigation, options: AuthManagerOptions) {
    this.#client = client;
    this.#navigation = navigation;
    this.#refreshSkewMilliseconds = options.refreshSkewMilliseconds;
    this.#clock = options.clock ?? systemClock;
  }

  async beginSignIn(returnTo?: string | null) {
    const { redirectTo, state } = await this.#client.begin(this.#navigation.callbackUrl);

    return {
      redirectTo,
      transaction: { state, returnTo: this.#navigation.resolveReturnTo(returnTo) },
    };
  }

  async completeSignIn(callbackUrl: URL, transaction: AuthorizationTransaction) {
    // Reverse proxies may expose an internal request origin here; the token exchange must reuse the registered URI.
    const canonicalCallbackUrl = this.#navigation.callbackUrl;
    canonicalCallbackUrl.search = callbackUrl.search;

    return {
      session: await this.#client.complete(canonicalCallbackUrl, transaction.state),
      redirectTo: this.#navigation.returnToUrl(transaction.returnTo),
    };
  }

  async renew(session: Session): Promise<Session> {
    if (session.expiresAt > this.#clock() + this.#refreshSkewMilliseconds) {
      this.#client.getAccessToken(session);

      return session;
    }

    // Share only in-flight grants across tabs and concurrent page and BFF requests.
    const pending = this.#renewals.get(session.authorizationState);
    if (pending) {
      return pending;
    }
    const renewal = this.#refresh(session);
    this.#renewals.set(session.authorizationState, renewal);
    try {
      return await renewal;
    } finally {
      this.#renewals.delete(session.authorizationState);
    }
  }

  async #refresh(session: Session): Promise<Session> {
    let renewed: Session;
    try {
      renewed = await this.#client.renew(session);
    } catch (error) {
      if (error instanceof SessionRenewalError) {
        throw error;
      }
      throw new SessionRenewalError("Authorization session renewal failed", { cause: error });
    }
    if (renewed.user.id !== session.user.id) {
      throw new InvalidSessionError("Authorization subject changed during renewal");
    }

    return renewed;
  }

  async authorize(session: Session): Promise<AuthorizedSession> {
    const current = await this.renew(session);

    return { session: current, accessToken: this.#client.getAccessToken(current) };
  }

  async signOut(session?: Session): Promise<URL> {
    const redirectUrl = this.#navigation.postLogoutRedirectUrl;
    if (!session) {
      return redirectUrl;
    }

    return this.#client.end(session, redirectUrl).catch(() => redirectUrl);
  }
}
