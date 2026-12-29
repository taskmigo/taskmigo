import "server-only";

import * as client from "openid-client";
import { z } from "zod";

import { InvalidSessionError, type AuthorizationClient, type Session, type User } from "./core";

type AuthorizationState = { version: string; state: string; nonce: string; codeVerifier: string };
type SessionState = { version: string; accessToken: string; refreshToken: string; idToken: string };
type Tokens = client.TokenEndpointResponse & client.TokenEndpointResponseHelpers;
type UserClaims = { id: string; userId: string | undefined; name: string | undefined; locale: string | undefined };

export interface OpenIdClientConfig {
  issuer: URL;
  clientId: string;
  clientSecret: string;
  scope: string;
  stateVersion: string;
  allowInsecureRequests?: boolean;
}

export class OpenIdAuthorizationClient implements AuthorizationClient {
  static readonly #PKCE_METHOD = "S256";
  /**
   * Limits each provider request. The renewal lock's lease must outlast discovery plus one refresh, and the limit must
   * exceed the provider's own two-second wait for a busy grant.
   */
  static readonly #REQUEST_TIMEOUT_SECONDS = 8;

  readonly #issuer: URL;
  readonly #clientId: string;
  readonly #clientSecret: string;
  readonly #scope: string;
  readonly #stateVersion: string;
  readonly #allowInsecureRequests: boolean;
  readonly #authorizationStateSchema: z.ZodType<AuthorizationState>;
  readonly #sessionStateSchema: z.ZodType<SessionState>;
  #configurationPromise: Promise<client.Configuration> | undefined;

  constructor(config: OpenIdClientConfig) {
    this.#issuer = new URL(config.issuer);
    this.#clientId = config.clientId;
    this.#clientSecret = config.clientSecret;
    this.#scope = config.scope;
    this.#stateVersion = config.stateVersion;
    this.#allowInsecureRequests = config.allowInsecureRequests ?? false;

    this.#authorizationStateSchema = z.object({
      version: z.literal(this.#stateVersion),
      state: z.string(),
      nonce: z.string(),
      codeVerifier: z.string(),
    });

    this.#sessionStateSchema = z.object({
      version: z.literal(this.#stateVersion),
      accessToken: z.string(),
      refreshToken: z.string(),
      idToken: z.string(),
    });
  }

  async begin(redirectUri: URL) {
    const codeVerifier = client.randomPKCECodeVerifier();

    const authorizationState: AuthorizationState = {
      version: this.#stateVersion,
      state: client.randomState(),
      nonce: client.randomNonce(),
      codeVerifier,
    };

    return {
      redirectTo: client.buildAuthorizationUrl(await this.#configuration(), {
        redirect_uri: redirectUri.href,
        scope: this.#scope,
        state: authorizationState.state,
        nonce: authorizationState.nonce,
        code_challenge: await client.calculatePKCECodeChallenge(codeVerifier),
        code_challenge_method: OpenIdAuthorizationClient.#PKCE_METHOD,
      }),
      state: OpenIdAuthorizationClient.#encode(authorizationState),
    };
  }

  async complete(callbackUrl: URL, state: string): Promise<Session> {
    const authorizationState = OpenIdAuthorizationClient.#decode(state, this.#authorizationStateSchema);

    const tokens = await client.authorizationCodeGrant(await this.#configuration(), callbackUrl, {
      pkceCodeVerifier: authorizationState.codeVerifier,
      expectedState: authorizationState.state,
      expectedNonce: authorizationState.nonce,
      idTokenExpected: true,
    });

    const claims = tokens.claims();
    if (!claims) {
      throw new Error("Authorization server returned no ID token claims");
    }
    if (!tokens.refresh_token || !tokens.id_token) {
      throw new Error("Authorization server returned a non-renewable session");
    }

    const subject = OpenIdAuthorizationClient.#claimString(claims, "sub");
    if (!subject) {
      throw new Error("Authorization server returned no subject claim");
    }

    return this.#createSession(tokens, {
      user: OpenIdAuthorizationClient.#user({
        id: subject,
        userId: OpenIdAuthorizationClient.#claimString(claims, "user_id"),
        name: OpenIdAuthorizationClient.#claimString(claims, "name"),
        locale: OpenIdAuthorizationClient.#claimString(claims, "locale"),
      }),
      refreshToken: tokens.refresh_token,
      idToken: tokens.id_token,
    });
  }

  async renew(session: Session): Promise<Session> {
    let previous: SessionState;
    try {
      previous = OpenIdAuthorizationClient.#decode(session.authorizationState, this.#sessionStateSchema);
    } catch (error) {
      throw new InvalidSessionError("Authorization session state is invalid", { cause: error });
    }

    let tokens: Tokens;
    try {
      tokens = await client.refreshTokenGrant(await this.#configuration(), previous.refreshToken);
    } catch (error) {
      if (error instanceof client.ResponseBodyError && error.error === "invalid_grant") {
        throw new InvalidSessionError("Authorization session can no longer be renewed", { cause: error });
      }
      throw error;
    }
    const claims = tokens.claims();

    return this.#createSession(tokens, {
      user: OpenIdAuthorizationClient.#user({
        id: OpenIdAuthorizationClient.#claimString(claims, "sub") ?? session.user.id,
        userId: OpenIdAuthorizationClient.#claimString(claims, "user_id") ?? session.user.userId,
        name: OpenIdAuthorizationClient.#claimString(claims, "name") ?? session.user.name,
        locale: OpenIdAuthorizationClient.#claimString(claims, "locale") ?? session.user.locale,
      }),
      refreshToken: tokens.refresh_token ?? previous.refreshToken,
      idToken: tokens.id_token ?? previous.idToken,
    });
  }

  getAccessToken(session: Session): string {
    try {
      return OpenIdAuthorizationClient.#decode(session.authorizationState, this.#sessionStateSchema).accessToken;
    } catch (error) {
      throw new InvalidSessionError("Authorization session state is invalid", { cause: error });
    }
  }

  async isActive(accessToken: string): Promise<boolean> {
    const result = await client.tokenIntrospection(await this.#configuration(), accessToken);

    return result.active;
  }

  async end(session: Session, postLogoutRedirectUri: URL): Promise<URL> {
    const { idToken } = OpenIdAuthorizationClient.#decode(session.authorizationState, this.#sessionStateSchema);

    return client.buildEndSessionUrl(await this.#configuration(), {
      id_token_hint: idToken,
      post_logout_redirect_uri: postLogoutRedirectUri.href,
    });
  }

  #createSession(
    tokens: Tokens,
    { user, refreshToken, idToken }: { user: User; refreshToken: string; idToken: string },
  ): Session {
    return {
      user,
      expiresAt: OpenIdAuthorizationClient.#tokenExpiresAt(tokens),
      authorizationState: OpenIdAuthorizationClient.#encode({
        version: this.#stateVersion,
        accessToken: tokens.access_token,
        refreshToken,
        idToken,
      }),
    };
  }

  #configuration(): Promise<client.Configuration> {
    return (this.#configurationPromise ??= this.#discover());
  }

  async #discover(): Promise<client.Configuration> {
    try {
      return await client.discovery(
        this.#issuer,
        this.#clientId,
        { client_secret: this.#clientSecret },
        client.ClientSecretBasic(this.#clientSecret),
        {
          timeout: OpenIdAuthorizationClient.#REQUEST_TIMEOUT_SECONDS,
          ...(this.#allowInsecureRequests ? OpenIdAuthorizationClient.#developmentDiscoveryOptions() : {}),
        },
      );
    } catch (error) {
      this.#configurationPromise = undefined;
      throw error;
    }
  }

  static #encode(value: AuthorizationState | SessionState): string {
    return new TextEncoder().encode(JSON.stringify(value)).toBase64({ alphabet: "base64url", omitPadding: true });
  }

  static #decode<T>(value: string, schema: z.ZodType<T>): T {
    const bytes = Uint8Array.fromBase64(value, { alphabet: "base64url" });

    return schema.parse(JSON.parse(new TextDecoder().decode(bytes)) as unknown);
  }

  static #tokenExpiresAt(tokens: Tokens): number {
    const expiresIn = tokens.expiresIn();
    if (!expiresIn || expiresIn < 0) {
      throw new Error("Authorization server returned an invalid token lifetime");
    }

    return Date.now() + expiresIn * 1000;
  }

  static #claimString(claims: unknown, name: "sub" | "user_id" | "name" | "locale"): string | undefined {
    if (typeof claims !== "object" || claims === null || !Object.hasOwn(claims, name)) {
      return;
    }
    const value = (claims as Record<string, unknown>)[name];

    return typeof value === "string" && value.length > 0 ? value : undefined;
  }

  static #user({ id, userId, name, locale }: UserClaims): User {
    return {
      id,
      ...(userId === undefined ? {} : { userId }),
      ...(name === undefined ? {} : { name }),
      ...(locale === undefined ? {} : { locale }),
    };
  }

  static #developmentDiscoveryOptions(): client.DiscoveryRequestOptions {
    // oxlint-disable-next-line typescript/no-deprecated -- loopback development only
    return { execute: [client.allowInsecureRequests] };
  }
}
