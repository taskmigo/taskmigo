import { expect, test } from "#/sdk";

test.describe("Sign-in", { tag: "@feature/authentication" }, () => {
  test(
    "system user completes the deployed Authorization Code flow",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      await test.step("Given an unauthenticated visitor", async () => {
        expect(await taskmigo.web.account.sessionCookie()).toBeUndefined();
      });

      const username = await test.step("When the System User signs in", async () => taskmigo.web.signIn());

      await test.step("Then the System User has an authenticated session", async () => {
        const session = await taskmigo.web.account.session();
        expect(session.authenticated).toBe(true);
        expect(session.user?.id).toBe(username);

        const sessionCookie = await taskmigo.web.account.sessionCookie();
        expect(sessionCookie).toBeDefined();
        expect(sessionCookie?.httpOnly).toBe(true);
      });
    },
  );

  test(
    "sign-in preserves the requested ticket route and query",
    {
      tag: "@smoke",
      annotation: [
        { type: "requirement", description: "AUTHENTICATION-FR-0001" },
        { type: "testcase", description: "WORKSPACE-TC-0001:PbOC9ZL9" },
      ],
    },
    async ({ taskmigo }) => {
      await test.step("Given an unauthenticated visitor", async () => {
        expect(await taskmigo.web.account.sessionCookie()).toBeUndefined();
      });

      await test.step("When the visitor signs in to the requested Ticket destination", async () => {
        await taskmigo.web.signIn({ to: "/org/default/tickets?source=deep-link" });
      });

      await test.step("Then the authenticated visitor reaches the requested destination", async () => {
        await expect(taskmigo.page).toHaveURL(
          (url) => url.pathname + url.search === "/org/default/tickets?source=deep-link",
        );
        await expect(taskmigo.page.getByRole("heading", { name: "Tickets", exact: true })).toBeVisible();
        expect((await taskmigo.web.account.session()).authenticated).toBe(true);
      });
    },
  );

  test(
    "failed login preserves the OAuth request for a successful retry",
    {
      annotation: [
        { type: "requirement", description: "AUTHENTICATION-UI-0001" },
        { type: "testcase", description: "WORKSPACE-TC-0002:ROH6zskG" },
      ],
    },
    async ({ taskmigo }, testInfo) => {
      const page = taskmigo.page;

      await test.step("Given a visitor at the sign-in form", async () => {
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
      });

      await test.step("When the visitor submits invalid credentials", async () => {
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
      });

      await test.step("Then safe feedback allows the visitor to retry", async () => {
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
      });

      const username = await test.step("When the visitor retries with valid credentials", async () =>
        taskmigo.web.completeSignIn());

      await test.step("Then the visitor is authenticated", async () => {
        const session = await taskmigo.web.account.session();
        expect(session.authenticated).toBe(true);
        expect(session.user?.id).toBe(username);
      });
    },
  );

  test("credential form requires CSRF protection", async ({ taskmigo }) => {
    await test.step("Given a visitor at the credential form", async () => {
      await taskmigo.web.account.open();
      await taskmigo.web.authorization.expectLoginForm();
    });

    const response = await test.step("When credentials are submitted without a CSRF token", async () =>
      taskmigo.page.request.post(taskmigo.page.url(), {
        form: { username: "nonexistent-login-test-user", password: "invalid-password" },
        maxRedirects: 0,
      }));

    await test.step("Then the credential submission is forbidden", async () => {
      expect(response.status()).toBe(403);
    });
  });

  test("credential form rejects an invalid CSRF token", async ({ taskmigo }) => {
    await test.step("Given a visitor at the credential form", async () => {
      await taskmigo.web.account.open();
      await taskmigo.web.authorization.expectLoginForm();
    });

    const response = await test.step("When credentials are submitted with an invalid CSRF token", async () =>
      taskmigo.page.request.post(taskmigo.page.url(), {
        form: { username: "nonexistent-login-test-user", password: "invalid-password", _csrf: "invalid" },
        maxRedirects: 0,
      }));

    await test.step("Then the credential submission is forbidden", async () => {
      expect(response.status()).toBe(403);
    });
  });

  // CSR requires JavaScript for the credential controls; the shell must not pretend sign-in is available.
  test.describe("Without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("shows explicit instructions without a duplicate credential form", async ({ taskmigo }) => {
      const page = await test.step("Given a browser configured without JavaScript", async () => taskmigo.page);

      await test.step("When the visitor opens the sign-in page", async () => {
        await taskmigo.web.account.open();
      });

      await test.step("Then the page explains the limitation without exposing credential controls", async () => {
        await expect(page).toHaveURL(/\/login$/);
        await expect(page.getByText("Enable JavaScript to sign in.")).toBeVisible();
        await expect(page.getByLabel("Username")).toHaveCount(0);
        await expect(page.getByLabel("Password")).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
        await expect(page.locator('meta[name="_csrf"]')).toHaveAttribute("content", /.+/);
      });
    });
  });
});

test.describe("Protected documents", { tag: "@feature/authentication" }, () => {
  test.use({ javaScriptEnabled: false });
  test(
    "redirects before serving workspace HTML without JavaScript",
    {
      tag: "@smoke",
      annotation: [
        { type: "requirement", description: "AUTHENTICATION-FR-0001" },
        { type: "testcase", description: "WORKSPACE-TC-0005:ZfleLvrg" },
      ],
    },
    async ({ page }) => {
      const destination = "/org/default/tickets?source=direct";
      await test.step("Given a visitor without a session", async () => {
        const first = await page.request.get(destination, { maxRedirects: 0 });
        expect(first.status()).toBe(303);
        expect(first.headers()["location"]).toContain("/api/auth/login?returnTo=" + encodeURIComponent(destination));
        expect(await first.text()).not.toMatch(/<aside|Connecting workspace|<main/);
      });
      const response = await test.step("When the visitor follows the sign-in redirects", () => page.goto(destination));
      await test.step("Then the login document arrives without workspace startup UI", async () => {
        expect(response?.request().redirectedFrom()).toBeTruthy();
        await expect(page).toHaveURL((url) => url.pathname === "/login");
        await expect(page.locator("aside")).toHaveCount(0);
        await expect(page.getByText("Connecting workspace…")).toHaveCount(0);
      });
    },
  );
});
