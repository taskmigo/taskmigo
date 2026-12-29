import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import express from "express";
import { Provider } from "oidc-provider";

import { createNetworkLog } from "./network-log.ts";

export function renderContext(html: string, csrf: string, failed: boolean, passwordChange = false) {
  const values = [
    ['th:content="${loginCsrf.token}"', 'content="' + csrf + '"'],
    ['th:content="${loginCsrf.parameterName}"', 'content="_csrf"'],
    [
      'th:attr="data-login-failed=${loginFailed},data-password-change=${passwordChange},data-password-changed=${passwordChanged}"',
      'data-login-failed="' + failed + '" data-password-change="' + passwordChange + '" data-password-changed="false"',
    ],
  ] as const;
  if (!/^[a-zA-Z0-9_-]+$/.test(csrf)) throw new Error("Invalid fixture interaction identifier");
  for (const [marker, value] of values) {
    if (!html.includes(marker)) throw new Error("Missing server context marker: " + marker);
    html = html.replace(marker, value);
  }
  return html;
}

interface AuthorizationFixture {
  issuer: string;
  webOrigin: string;
  assetDirectory: string;
  networkLogPath?: string | undefined;
}

export function createAuthorizationFixture({
  issuer,
  webOrigin,
  assetDirectory,
  networkLogPath,
}: AuthorizationFixture) {
  const accountId = "preview-user";
  // The identity of the same User in the API fixture.
  const userId = "00000000-0000-4000-8000-000000000001";
  const provider = new Provider(issuer, {
    clients: [
      {
        client_id: "visual-fixture",
        client_secret: "visual-fixture-client-secret-not-for-production",
        redirect_uris: [webOrigin + "/api/auth/callback"],
        post_logout_redirect_uris: [webOrigin + "/"],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "client_secret_basic",
      },
    ],
    cookies: {
      keys: [randomBytes(32).toString("hex")],
      short: { secure: false },
      long: { secure: false },
    },
    claims: { openid: ["sub", "user_id"], profile: ["name"] },
    conformIdTokenClaims: false,
    issueRefreshToken: () => true,
    pkce: { required: () => true },
    interactions: { url: () => "/login" },
    features: {
      devInteractions: { enabled: false },
      introspection: { enabled: true },
      rpInitiatedLogout: {
        enabled: true,
        logoutSource(ctx, form) {
          // The trusted test client has already requested logout. Submit the provider-owned form.
          ctx.body =
            form +
            '<button id="confirm-logout" type="submit" form="op.logoutForm" name="logout" value="yes">Continue</button>' +
            '<script>document.getElementById("confirm-logout").click()</script>';
        },
      },
    },
    async findAccount(_ctx, id) {
      if (id !== accountId) return undefined;
      return { accountId, claims: async () => ({ sub: accountId, user_id: userId, name: "Preview User" }) };
    },
  });
  const app = express();
  app.disable("x-powered-by");
  if (networkLogPath) app.use(createNetworkLog(networkLogPath));
  app.get("/health", (_request, response) => response.json({ ready: true }));
  app.use("/login/assets", express.static(resolve(assetDirectory, "assets"), { fallthrough: false }));
  app.get("/login", async (request, response) => {
    const interaction = await provider.interactionDetails(request, response);
    if (interaction.prompt.name === "consent") {
      const grant = new provider.Grant({
        accountId: interaction.session.accountId,
        clientId: interaction.params.client_id,
      });
      const { missingOIDCScope, missingOIDCClaims } = interaction.prompt.details;
      if (missingOIDCScope) grant.addOIDCScope(missingOIDCScope.join(" "));
      if (missingOIDCClaims) grant.addOIDCClaims(missingOIDCClaims);
      return provider.interactionFinished(
        request,
        response,
        { consent: { grantId: await grant.save() } },
        { mergeWithLastSubmission: true },
      );
    }
    if (interaction.prompt.name !== "login") throw new Error("Unexpected fixture interaction");
    const html = await readFile(resolve(assetDirectory, "index.html"), "utf8");
    response.set("Cache-Control", "no-store");
    return response.type("html").send(renderContext(html, interaction.uid, Object.hasOwn(request.query, "error")));
  });
  app.get("/change-password", async (_request, response) => {
    const html = await readFile(resolve(assetDirectory, "index.html"), "utf8");
    return response.type("html").send(renderContext(html, "visual-password-change", false, true));
  });
  app.post("/login", express.urlencoded({ extended: false, limit: "16kb" }), async (request, response) => {
    const interaction = await provider.interactionDetails(request, response);
    if (interaction.prompt.name !== "login" || request.body["_csrf"] !== interaction.uid) {
      return response.status(403).json({ error: "invalid_csrf" });
    }
    if (request.body["username"] !== "preview" || request.body["password"] !== "preview") {
      return response.redirect(303, "/login?error");
    }
    return provider.interactionFinished(
      request,
      response,
      { login: { accountId } },
      { mergeWithLastSubmission: false },
    );
  });
  app.use(provider.callback());
  return app;
}

if (import.meta.main) {
  const app = createAuthorizationFixture({
    issuer: "http://127.0.0.1:4174",
    webOrigin: "http://127.0.0.1:4173",
    assetDirectory: fileURLToPath(new URL("../../../client/hosts/authorization/dist/", import.meta.url)),
    networkLogPath: process.env["VISUAL_OIDC_NETWORK_LOG"],
  });
  app.listen(4174, "127.0.0.1");
}
