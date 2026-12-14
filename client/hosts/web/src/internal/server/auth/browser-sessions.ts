import "server-only";

import { randomUUID } from "node:crypto";
import { CookieState, type CookieAttributes, type CookieReader, type CookieWriter } from "@taskmigo/foundation/state";
import type { Session } from "@taskmigo/auth";

interface LoginSession {
  readonly generation: string;
  readonly session: Session;
}

/**
 * Browser session response-order protection. Only login creates the marker;
 * renewal cannot recreate it after logout. This is not token revocation.
 * See issue #514 for the deeper authentication lifecycle investigation.
 */
export class BrowserSessions {
  readonly #session: CookieState<LoginSession>;
  readonly #login: CookieState<string>;

  constructor(session: CookieState<LoginSession>) {
    this.#session = session;

    this.#login = new CookieState({
      name: session.name + "_login",
      codec: { encode: (value: string) => value, decode: (value) => value },
      attributes: session.attributes,
    });
  }

  get name() {
    return this.#session.name;
  }

  get attributes() {
    return this.#session.attributes;
  }

  #read(cookies: CookieReader): LoginSession | undefined {
    const login = this.#login.read(cookies);
    const session = this.#session.read(cookies);

    return login && session?.generation === login ? session : undefined;
  }

  read(cookies: CookieReader): Session | undefined {
    return this.#read(cookies)?.session;
  }

  write(cookies: CookieWriter<CookieAttributes>, session: Session): void {
    const generation = randomUUID();

    this.#session.write(cookies, { generation, session });
    this.#login.write(cookies, generation);
  }

  renew(cookies: CookieWriter<CookieAttributes>, request: CookieReader, session: Session): void {
    const previous = this.#read(request);
    if (previous) {
      this.#session.write(cookies, { generation: previous.generation, session });
    }
  }

  clear(cookies: CookieWriter<CookieAttributes>): void {
    // Match the configured cookie path, including non-root deployments.
    cookies.set(this.#login.name, "", { ...this.#login.attributes, maxAge: 0 });
    cookies.set(this.#session.name, "", { ...this.#session.attributes, maxAge: 0 });
  }
}
