import "server-only";

import { z } from "zod";

const url = z.url().transform((value) => new URL(value));
const nonNegativeInteger = z.coerce.number().int().nonnegative();

// An unset variable and an empty one both mean that Redis needs no such credential.
const optionalText = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const positiveInteger = z.coerce.number().int().positive();

const port = z.coerce.number().int().min(1).max(65_535);

const redisNodes = z.string().transform((value, context) =>
  value.split(",").map((address) => {
    const node = z
      .object({ host: z.string().min(1), port })
      .safeParse(/^\s*(?<host>.*):(?<port>\d+)\s*$/u.exec(address)?.groups);

    if (!node.success) {
      context.addIssue({ code: "custom", message: "Expected host:port, separated by commas" });

      return z.NEVER;
    }

    return node.data;
  }),
);

const redisTopologySchema = z.discriminatedUnion("TASKMIGO_REDIS_MODE", [
  z.object({
    TASKMIGO_REDIS_MODE: z.literal("standalone"),
    TASKMIGO_REDIS_HOST: z.string().min(1),
    TASKMIGO_REDIS_PORT: port,
  }),
  z.object({
    TASKMIGO_REDIS_MODE: z.literal("sentinel"),
    TASKMIGO_REDIS_SENTINEL_NODES: redisNodes,
    TASKMIGO_REDIS_SENTINEL_MASTER: z.string().min(1),
    TASKMIGO_REDIS_SENTINEL_USERNAME: optionalText,
    TASKMIGO_REDIS_SENTINEL_PASSWORD: optionalText,
  }),
]);

/** Leaves absent credentials out, because an undefined one is not the same to the Redis client. */
function credentials(username: string | undefined, password: string | undefined) {
  return { ...(username ? { username } : {}), ...(password ? { password } : {}) };
}

function redisTopology(environment: z.infer<typeof redisTopologySchema>) {
  switch (environment.TASKMIGO_REDIS_MODE) {
    case "standalone": {
      return {
        mode: environment.TASKMIGO_REDIS_MODE,
        host: environment.TASKMIGO_REDIS_HOST,
        port: environment.TASKMIGO_REDIS_PORT,
      };
    }
    case "sentinel": {
      return {
        mode: environment.TASKMIGO_REDIS_MODE,
        master: environment.TASKMIGO_REDIS_SENTINEL_MASTER,
        nodes: environment.TASKMIGO_REDIS_SENTINEL_NODES,
        ...credentials(environment.TASKMIGO_REDIS_SENTINEL_USERNAME, environment.TASKMIGO_REDIS_SENTINEL_PASSWORD),
      };
    }
  }
}

const configSchema = z
  .object({
    TM_BROWSER_HOST_NAME: url,
    TASKMIGO_API_INTERNAL_URL: url,
    TASKMIGO_REDIS_TLS: z.stringbool(),
    TASKMIGO_REDIS_KEY_PREFIX: z.string().min(1),
    TASKMIGO_REDIS_USERNAME: optionalText,
    TASKMIGO_REDIS_PASSWORD: optionalText,
    TASKMIGO_AUTH_ISSUER: url,
    TASKMIGO_AUTH_CLIENT_ID: z.string().min(1),
    TASKMIGO_AUTH_CLIENT_SECRET: z.string().min(1),
    TASKMIGO_AUTH_SESSION_SECRET: z.string().min(32),
    TASKMIGO_AUTH_ALLOW_INSECURE_REQUESTS: z.stringbool(),
    TASKMIGO_AUTH_CALLBACK_PATH: z.string().min(1),
    TASKMIGO_AUTH_POST_LOGOUT_REDIRECT_PATH: z.string().min(1),
    TASKMIGO_AUTH_DEFAULT_RETURN_TO: z.string().min(1),
    TASKMIGO_AUTH_RETURN_TO_PARAMETER: z.string().min(1),
    TASKMIGO_AUTH_SCOPE: z.string().min(1),
    TASKMIGO_AUTH_OIDC_STATE_VERSION: z.string().min(1),
    TASKMIGO_AUTH_REFRESH_SKEW_MILLISECONDS: nonNegativeInteger,
    TASKMIGO_AUTH_COOKIE_VERSION: z.string().min(1),
    TASKMIGO_AUTH_COOKIE_HTTP_ONLY: z.stringbool(),
    TASKMIGO_AUTH_COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]),
    TASKMIGO_AUTH_COOKIE_SECURE: z.stringbool(),
    TASKMIGO_AUTH_COOKIE_PATH: z.string().min(1),
    TASKMIGO_AUTH_SESSION_COOKIE_NAME: z.string().min(1),
    TASKMIGO_AUTH_SESSION_COOKIE_AAD: z.string().min(1),
    TASKMIGO_AUTH_SESSION_MAX_AGE_SECONDS: positiveInteger,
    TASKMIGO_AUTH_TRANSACTION_COOKIE_NAME: z.string().min(1),
    TASKMIGO_AUTH_TRANSACTION_COOKIE_AAD: z.string().min(1),
    TASKMIGO_AUTH_TRANSACTION_MAX_AGE_SECONDS: positiveInteger,
  })
  .and(redisTopologySchema)
  .transform((environment) => {
    const cookieAttributes = Object.freeze({
      httpOnly: environment.TASKMIGO_AUTH_COOKIE_HTTP_ONLY,
      sameSite: environment.TASKMIGO_AUTH_COOKIE_SAME_SITE,
      secure: environment.TASKMIGO_AUTH_COOKIE_SECURE,
      path: environment.TASKMIGO_AUTH_COOKIE_PATH,
    });

    return Object.freeze({
      appUrl: environment.TM_BROWSER_HOST_NAME,
      apiInternalUrl: environment.TASKMIGO_API_INTERNAL_URL,
      redis: Object.freeze({
        topology: redisTopology(environment),
        tls: environment.TASKMIGO_REDIS_TLS,
        keyPrefix: environment.TASKMIGO_REDIS_KEY_PREFIX,
        ...credentials(environment.TASKMIGO_REDIS_USERNAME, environment.TASKMIGO_REDIS_PASSWORD),
      }),
      auth: Object.freeze({
        issuer: environment.TASKMIGO_AUTH_ISSUER,
        clientId: environment.TASKMIGO_AUTH_CLIENT_ID,
        clientSecret: environment.TASKMIGO_AUTH_CLIENT_SECRET,
        sessionSecret: environment.TASKMIGO_AUTH_SESSION_SECRET,
        allowInsecureRequests: environment.TASKMIGO_AUTH_ALLOW_INSECURE_REQUESTS,
        callbackPath: environment.TASKMIGO_AUTH_CALLBACK_PATH,
        postLogoutRedirectPath: environment.TASKMIGO_AUTH_POST_LOGOUT_REDIRECT_PATH,
        defaultReturnTo: environment.TASKMIGO_AUTH_DEFAULT_RETURN_TO,
        returnToParameter: environment.TASKMIGO_AUTH_RETURN_TO_PARAMETER,
        scope: environment.TASKMIGO_AUTH_SCOPE,
        oidcStateVersion: environment.TASKMIGO_AUTH_OIDC_STATE_VERSION,
        refreshSkewMilliseconds: environment.TASKMIGO_AUTH_REFRESH_SKEW_MILLISECONDS,
        sessionCookie: Object.freeze({
          name: environment.TASKMIGO_AUTH_SESSION_COOKIE_NAME,
          additionalAuthenticatedData: environment.TASKMIGO_AUTH_SESSION_COOKIE_AAD,
          maxAge: environment.TASKMIGO_AUTH_SESSION_MAX_AGE_SECONDS,
        }),
        transactionCookie: Object.freeze({
          name: environment.TASKMIGO_AUTH_TRANSACTION_COOKIE_NAME,
          additionalAuthenticatedData: environment.TASKMIGO_AUTH_TRANSACTION_COOKIE_AAD,
          maxAge: environment.TASKMIGO_AUTH_TRANSACTION_MAX_AGE_SECONDS,
        }),
        cookie: Object.freeze({
          version: environment.TASKMIGO_AUTH_COOKIE_VERSION,
          attributes: cookieAttributes,
        }),
      }),
    });
  });

export type Config = z.output<typeof configSchema>;

export const parseConfig = (environment: unknown): Config => configSchema.parse(environment);

/** Reads and validates server-only configuration when the auth runtime is first created. */
export const getConfig = (): Config => parseConfig(process.env);
