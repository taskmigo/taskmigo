import { expect, test } from "#taskmigo-sdk";

test.describe("OAuth login", { tag: ["@auth", "@login"] }, () => {
  test("system user completes the deployed Authorization Code flow", { tag: "@smoke" }, async ({ taskmigo }) => {
    const username = await taskmigo.signIn();

    const session = await taskmigo.web.account.session();
    expect(session.authenticated).toBe(true);
    expect(session.user?.id).toBe(username);

    const sessionCookie = await taskmigo.web.account.sessionCookie();
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie?.httpOnly).toBe(true);
  });

  test("sign-in preserves the requested work item route and query", async ({ taskmigo }) => {
    await taskmigo.web.signInTo("/work/items?source=deep-link");
    await expect(taskmigo.page).toHaveURL((url) => url.pathname + url.search === "/work/items?source=deep-link");
    await expect(taskmigo.page.getByRole("heading", { name: "Work items", exact: true })).toBeVisible();
    expect((await taskmigo.web.account.session()).authenticated).toBe(true);
  });

  test("failed login preserves the OAuth request for a successful retry", async ({ taskmigo }, testInfo) => {
    const page = taskmigo.page;
    await page.setViewportSize({ width: 1440, height: 900 });
    await taskmigo.web.account.open();
    await taskmigo.web.authorization.expectLoginForm();
    await expect(page.locator('input[name="_csrf"]')).toHaveValue(/.+/);
    await expect(page.getByLabel("Username")).toHaveAttribute("data-slot", "input");
    await expect(page.getByRole("button", { name: "Sign in" })).toHaveAttribute("data-slot", "button");
    await expect(page.getByRole("button", { name: "Sign in" })).toHaveCSS("background-color", "rgb(79, 70, 229)");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.getByRole("button", { name: "Sign in" })).toHaveCSS("background-color", "rgb(165, 180, 252)");
    await testInfo.attach("authorization-server-login-dark", {
      body: await page.screenshot({ animations: "disabled", caret: "hide" }),
      contentType: "image/png",
    });
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.getByRole("alert")).toBeHidden();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await testInfo.attach("authorization-server-login", {
      body: await page.screenshot({ animations: "disabled", caret: "hide" }),
      contentType: "image/png",
    });
    const usernameField = page.getByLabel("Username");
    const passwordField = page.getByLabel("Password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(usernameField).toBeFocused();
    await page.locator('label[for="username"]').click();
    await expect(usernameField).toBeFocused();
    await usernameField.fill("nonexistent-login-test-user");
    await page.keyboard.press("Tab");
    await expect(passwordField).toBeFocused();
    await passwordField.fill("invalid-password");
    await passwordField.press("Enter");

    await expect(page.getByRole("alert")).toHaveText(
      "Unable to sign in. Check your username and password and try again.",
    );
    await expect(page.getByLabel("Password")).toHaveValue("");
    await expect(page).toHaveURL(/\/login\?error(?:=.*)?$/);
    await taskmigo.web.authorization.expectLoginForm();
    await testInfo.attach("authorization-server-login-error", {
      body: await page.screenshot({ animations: "disabled", caret: "hide" }),
      contentType: "image/png",
    });

    const username = await taskmigo.web.completeSignIn();
    const session = await taskmigo.web.account.session();
    expect(session.authenticated).toBe(true);
    expect(session.user?.id).toBe(username);
  });

  test("credential form requires CSRF protection", async ({ taskmigo }) => {
    await taskmigo.web.account.open();
    await taskmigo.web.authorization.expectLoginForm();

    const response = await taskmigo.page.request.post(taskmigo.page.url(), {
      form: { username: "nonexistent-login-test-user", password: "invalid-password" },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(403);
  });

  test("credential form rejects an invalid CSRF token", async ({ taskmigo }) => {
    await taskmigo.web.account.open();
    await taskmigo.web.authorization.expectLoginForm();

    const response = await taskmigo.page.request.post(taskmigo.page.url(), {
      form: { username: "nonexistent-login-test-user", password: "invalid-password", _csrf: "invalid" },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(403);
  });
});

// CSR requires JavaScript for the credential controls; the shell must not pretend sign-in is available.
test.describe("Authorization UI without JavaScript", { tag: ["@auth", "@login"] }, () => {
  test.use({ javaScriptEnabled: false });

  test("shows explicit instructions without a duplicate credential form", async ({ taskmigo }) => {
    const page = taskmigo.page;
    await taskmigo.web.account.open();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText("Enable JavaScript to sign in.")).toBeVisible();
    await expect(page.getByLabel("Username")).toHaveCount(0);
    await expect(page.getByLabel("Password")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
    await expect(page.locator('meta[name="_csrf"]')).toHaveAttribute("content", /.+/);
  });
});
