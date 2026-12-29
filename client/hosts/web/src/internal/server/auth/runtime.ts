import "server-only";

import {
  AuthNavigation,
  DefaultAuthManager,
  type AuthManager,
  type AuthorizationTransaction,
  type Session,
  type SessionReference,
  type User,
} from "@taskmigo/auth";
import { OpenIdAuthorizationClient } from "@taskmigo/auth/openid-client";
import { getConfig, type Config } from "@taskmigo/config/server";
import { SealedValue } from "@taskmigo/foundation/node/sealed-value";
import { globalSingleton } from "@taskmigo/foundation/runtime";
import { CookieState, type CookieAttributes } from "@taskmigo/foundation/state";
import { RedisConnection, RedisLocks } from "@taskmigo/redis";
import { cookies } from "next/headers";
import { z } from "zod";
import { recordRenewalOutcome } from "../telemetry/renewal-outcome";
import { redisRenewalLock } from "./renewal-lock";
import { RedisSessionStore } from "./session-store";

const AUTH_RUNTIME = Symbol.for("taskmigo.auth.runtime");

const REDIS_TIMEOUT_MILLISECONDS = 1000;

const TRANSACTION_SCHEMA = z.object({ state: z.string().min(1), returnTo: z.string().min(1) });

const USER_SCHEMA = z
  .object({
    id: z.string().min(1),
    userId: z.uuid().optional(),
    name: z.string().min(1).optional(),
    locale: z.string().min(1).optional(),
  })
  .transform(({ id, userId, name, locale }): User => ({
    id,
    ...(userId === undefined ? {} : { userId }),
    ...(name === undefined ? {} : { name }),
    ...(locale === undefined ? {} : { locale }),
  }));

const SESSION_SCHEMA = z.object({
  user: USER_SCHEMA,
  expiresAt: z.number(),
  authorizationState: z.string().min(1),
});

interface EncryptedCookieOptions {
  name: string;
  secret: string;
  version: string;
  additionalAuthenticatedData: string;
  attributes: CookieAttributes;
}

export interface AuthContext {
  readonly isActive: (accessToken: string) => Promise<boolean>;
  readonly manager: AuthManager;
  readonly returnToParameter: string;
  /**
   * The browser's reference to its login. Only a sign-in writes it and only a sign-out clears it, so a late response
   * to any other request cannot replace or end a newer login.
   */
  readonly sessions: CookieState<SessionReference>;
  readonly transactions: CookieState<AuthorizationTransaction>;
}

function encryptedCookie<T>(options: EncryptedCookieOptions, schema: z.ZodType<T>): CookieState<T> {
  return new CookieState({
    name: options.name,
    codec: new SealedValue({
      secret: options.secret,
      version: options.version,
      context: options.additionalAuthenticatedData,
      parse: (value) => schema.safeParse(value).data,
    }),
    attributes: options.attributes,
  });
}

export function createAuth(config: Config): AuthContext {
  const { appUrl, auth, redis } = config;
  const connection = new RedisConnection({ ...redis, timeoutMilliseconds: REDIS_TIMEOUT_MILLISECONDS });
  const keyPrefix = redis.keyPrefix + ":client";

  const authorizationClient = new OpenIdAuthorizationClient({
    issuer: auth.issuer,
    clientId: auth.clientId,
    clientSecret: auth.clientSecret,
    scope: auth.scope,
    stateVersion: auth.oidcStateVersion,
    allowInsecureRequests: auth.allowInsecureRequests,
  });

  const manager = new DefaultAuthManager(
    authorizationClient,
    new AuthNavigation({
      appUrl,
      callbackUrl: new URL(auth.callbackPath, appUrl),
      postLogoutRedirectUrl: new URL(auth.postLogoutRedirectPath, appUrl),
      defaultReturnTo: auth.defaultReturnTo,
    }),
    {
      refreshSkewMilliseconds: auth.refreshSkewMilliseconds,
      sessions: new RedisSessionStore(connection, {
        keyPrefix,
        maxAgeSeconds: auth.sessionCookie.maxAge,
        secret: auth.sessionSecret,
        version: auth.cookie.version,
        additionalAuthenticatedData: auth.sessionCookie.additionalAuthenticatedData,
        parse: (value) => SESSION_SCHEMA.safeParse(value).data,
      }),
      renewalLock: redisRenewalLock(new RedisLocks(connection, keyPrefix)),
      onRenewal: recordRenewalOutcome,
    },
  );

  const cookieAttributes = auth.cookie.attributes;

  return Object.freeze({
    manager,
    isActive: (accessToken: string) => authorizationClient.isActive(accessToken),
    returnToParameter: auth.returnToParameter,
    sessions: encryptedCookie(
      {
        name: auth.sessionCookie.name,
        secret: auth.sessionSecret,
        version: auth.cookie.version,
        additionalAuthenticatedData: auth.sessionCookie.additionalAuthenticatedData,
        attributes: { ...cookieAttributes, maxAge: auth.sessionCookie.maxAge },
      },
      z.uuid(),
    ),
    transactions: encryptedCookie(
      {
        name: auth.transactionCookie.name,
        secret: auth.sessionSecret,
        version: auth.cookie.version,
        additionalAuthenticatedData: auth.transactionCookie.additionalAuthenticatedData,
        attributes: { ...cookieAttributes, maxAge: auth.transactionCookie.maxAge },
      },
      TRANSACTION_SCHEMA,
    ),
  });
}

export function getAuth(): AuthContext {
  return globalSingleton(AUTH_RUNTIME, () => createAuth(getConfig()));
}

/** Reads the current login without renewing it. Rejects if the session store is unavailable. */
export async function getSession(): Promise<Session | undefined> {
  const { manager, sessions } = getAuth();
  const reference = sessions.read(await cookies());

  return reference === undefined ? undefined : manager.currentSession(reference);
}
