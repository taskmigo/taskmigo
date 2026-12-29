import { systemClock, type Clock } from "@taskmigo/foundation/runtime";

import { AuthNavigation } from "./navigation";

export { AuthNavigation, type AuthNavigationOptions } from "./navigation";

export interface User {
  /// The subject of the sign-in, which for Taskmigo is the sign-in username.
  id: string;
  /// The `user_id` claim: the stable identity of the signed-in User, as the API names them.
  userId?: string;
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

/** Names one browser login. It holds no credentials and stays the same until that login ends. */
export type SessionReference = string;

export interface StoredSession {
  readonly session: Session;
  /** Increases with every renewal of the same login. */
  readonly revision: number;
}

/**
 * The authoritative sessions, shared by every instance of the application. Methods reject when the store cannot
 * confirm an outcome; that never means that a login ended.
 */
export interface SessionStore {
  create(reference: SessionReference, session: Session): Promise<void>;
  /** Resolves to `undefined` once the login has ended. */
  read(reference: SessionReference): Promise<StoredSession | undefined>;
  /** Stores the successor of exactly this revision. Resolves to `false` if the login ended or already moved on. */
  replace(reference: SessionReference, previous: StoredSession, successor: Session): Promise<boolean>;
  /** Ends the login. With `unchanged`, only if that revision is still current. */
  remove(reference: SessionReference, unchanged?: StoredSession): Promise<void>;
}

/** Runs one renewal of a login at a time across every instance. Rejects without running it if that is not possible. */
export type RenewalLock = <T>(reference: SessionReference, renewal: () => Promise<T>) => Promise<T>;

/**
 * How a renewal ended:
 * - `renewed`: this instance rotated the grant and stored the successor;
 * - `joined`: another instance had already stored a usable successor;
 * - `shared`: another request in this instance was already renewing, so this one reused its result;
 * - `superseded`: the login moved on or ended while this instance was renewing it, so its result was discarded;
 * - `rejected`: the provider refused the grant and the login ended;
 * - `unconfirmed`: the grant may have been rotated, but no successor was stored.
 */
export type RenewalOutcome = "renewed" | "joined" | "shared" | "superseded" | "rejected" | "unconfirmed";

export interface AuthManager {
  beginSignIn(returnTo?: string | null): Promise<{ redirectTo: URL; transaction: AuthorizationTransaction }>;
  /** Starts a new login and ends the one it replaces in the same browser. */
  completeSignIn(
    callbackUrl: URL,
    transaction: AuthorizationTransaction,
    replaced?: SessionReference,
  ): Promise<{ redirectTo: URL; reference: SessionReference }>;
  /** Reads the login without renewing it. */
  currentSession(reference: SessionReference): Promise<Session | undefined>;
  renew(reference: SessionReference): Promise<Session>;
  authorize(reference: SessionReference): Promise<AuthorizedSession>;
  signOut(reference?: SessionReference): Promise<URL>;
}

export interface AuthManagerOptions {
  refreshSkewMilliseconds: number;
  sessions: SessionStore;
  renewalLock: RenewalLock;
  onRenewal?: (outcome: RenewalOutcome) => void;
  clock?: Clock;
}

// The auth manager is a process-wide singleton, but the framework may evaluate this module more than once (separate
// route bundles, hot reloads). A plain `instanceof` then fails across copies, so classification uses shared brands.
const SESSION_RENEWAL_BRAND = Symbol.for("taskmigo.auth.SessionRenewalError");
const INVALID_SESSION_BRAND = Symbol.for("taskmigo.auth.InvalidSessionError");

function hasBrand(value: unknown, brand: symbol): boolean {
  return typeof value === "object" && value !== null && Reflect.get(value, brand) === true;
}

/** The session cannot be used right now. Unless it is an {@link InvalidSessionError}, the login may still be valid. */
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
  readonly #renewals = new Map<SessionReference, Promise<Session>>();
  readonly #client: AuthorizationClient;
  readonly #navigation: AuthNavigation;
  readonly #refreshSkewMilliseconds: number;
  readonly #sessions: SessionStore;
  readonly #renewalLock: RenewalLock;
  readonly #onRenewal: (outcome: RenewalOutcome) => void;
  readonly #clock: Clock;

  constructor(client: AuthorizationClient, navigation: AuthNavigation, options: AuthManagerOptions) {
    this.#client = client;
    this.#navigation = navigation;
    this.#refreshSkewMilliseconds = options.refreshSkewMilliseconds;
    this.#sessions = options.sessions;
    this.#renewalLock = options.renewalLock;
    this.#onRenewal = options.onRenewal ?? (() => {});
    this.#clock = options.clock ?? systemClock;
  }

  async beginSignIn(returnTo?: string | null) {
    const { redirectTo, state } = await this.#client.begin(this.#navigation.callbackUrl);

    return {
      redirectTo,
      transaction: { state, returnTo: this.#navigation.resolveReturnTo(returnTo) },
    };
  }

  async completeSignIn(callbackUrl: URL, transaction: AuthorizationTransaction, replaced?: SessionReference) {
    // Reverse proxies may expose an internal request origin here; the token exchange must reuse the registered URI.
    const canonicalCallbackUrl = this.#navigation.callbackUrl;
    canonicalCallbackUrl.search = callbackUrl.search;

    const session = await this.#client.complete(canonicalCallbackUrl, transaction.state);
    const reference = crypto.randomUUID();
    await available(this.#sessions.create(reference, session));
    if (replaced) {
      await available(this.#sessions.remove(replaced));
    }

    return { reference, redirectTo: this.#navigation.returnToUrl(transaction.returnTo) };
  }

  async currentSession(reference: SessionReference): Promise<Session | undefined> {
    const stored = await available(this.#sessions.read(reference));

    return stored?.session;
  }

  async renew(reference: SessionReference): Promise<Session> {
    const { session } = await this.#read(reference);
    if (this.#isFresh(session)) {
      return session;
    }

    // Requests in this process share one attempt. Correctness across processes comes from the lock and the revision.
    const pending = this.#renewals.get(reference);
    if (pending) {
      this.#onRenewal("shared");

      return pending;
    }
    const renewal = available(this.#renewalLock(reference, () => this.#renewExclusively(reference)));
    this.#renewals.set(reference, renewal);
    try {
      return await renewal;
    } finally {
      this.#renewals.delete(reference);
    }
  }

  async #renewExclusively(reference: SessionReference): Promise<Session> {
    // The request may carry an old view of the login. Only the stored revision decides what to refresh.
    const previous = await this.#read(reference);
    if (this.#isFresh(previous.session)) {
      this.#onRenewal("joined");

      return previous.session;
    }

    let successor: Session;
    try {
      successor = await this.#refresh(previous.session);
    } catch (error) {
      if (error instanceof InvalidSessionError) {
        return this.#reject(reference, previous, error);
      }
      this.#onRenewal("unconfirmed");
      throw error;
    }

    let stored: boolean;
    try {
      stored = await this.#sessions.replace(reference, previous, successor);
    } catch (error) {
      this.#onRenewal("unconfirmed");
      throw error;
    }
    if (stored) {
      this.#onRenewal("renewed");

      return successor;
    }
    this.#onRenewal("superseded");
    const current = await this.#read(reference);

    return current.session;
  }

  /** Ends the login only if the refused revision is still current; a peer may have renewed it after a lost lock. */
  async #reject(reference: SessionReference, refused: StoredSession, error: InvalidSessionError): Promise<Session> {
    await this.#sessions.remove(reference, refused);
    const current = await this.#sessions.read(reference);
    this.#onRenewal(current ? "superseded" : "rejected");
    if (!current) {
      throw error;
    }

    return current.session;
  }

  async #refresh(session: Session): Promise<Session> {
    const renewed = await this.#client.renew(session);
    if (renewed.user.id !== session.user.id) {
      throw new InvalidSessionError("Authorization subject changed during renewal");
    }

    return renewed;
  }

  async #read(reference: SessionReference): Promise<StoredSession> {
    const stored = await available(this.#sessions.read(reference));
    if (!stored) {
      throw new InvalidSessionError("The login has ended");
    }

    return stored;
  }

  #isFresh(session: Session): boolean {
    return session.expiresAt > this.#clock() + this.#refreshSkewMilliseconds;
  }

  async authorize(reference: SessionReference): Promise<AuthorizedSession> {
    const session = await this.renew(reference);

    return { session, accessToken: this.#client.getAccessToken(session) };
  }

  async signOut(reference?: SessionReference): Promise<URL> {
    const redirectUrl = this.#navigation.postLogoutRedirectUrl;
    const session = reference && (await this.currentSession(reference));
    if (!session) {
      return redirectUrl;
    }
    await available(this.#sessions.remove(reference));

    return this.#client.end(session, redirectUrl).catch(() => redirectUrl);
  }
}

/** Reports an unclassified failure as temporary, so an outage is never mistaken for the end of a login. */
async function available<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof SessionRenewalError) {
      throw error;
    }
    throw new SessionRenewalError("The session is temporarily unavailable", { cause: error });
  }
}
