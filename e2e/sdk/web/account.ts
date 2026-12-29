import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";

export interface BrowserSession {
  authenticated: boolean;
  user?: {
    id: string;
  };
}

/** The signed-in account as the workspace shows it. */
export class Account {
  readonly menu: Locator;

  constructor(
    readonly page: Page,
    private readonly context: BrowserContext,
  ) {
    this.menu = page.getByRole("button", { name: "Account menu" }).filter({ visible: true });
  }

  async open(path = "/overview"): Promise<void> {
    await test.step("Open the workspace", async () => {
      await this.page.goto(path);
    });
  }

  async reload(): Promise<void> {
    await test.step("Reload the workspace", async () => {
      await this.page.reload();
    });
  }

  async expectSignedIn(username: string): Promise<void> {
    await test.step(`Verify signed in as ${username}`, async () => {
      await expect(this.menu).toContainText(username);
    });
  }

  async signOut(): Promise<void> {
    await test.step("Sign out from the account menu", async () => {
      await this.menu.click();
      await this.page.getByRole("button", { name: "Sign out", exact: true }).click();
      await expect.poll(() => this.sessionCookie()).toBeUndefined();
    });
  }

  async session(): Promise<BrowserSession> {
    return test.step("Read browser session", async () =>
      this.page.evaluate(async () => {
        const response = await fetch("/api/auth/session", {
          headers: { Accept: "application/json" },
        });
        return (await response.json()) as BrowserSession;
      }));
  }

  async sessionCookie() {
    return test.step("Read session cookie", async () => {
      const cookies = await this.context.cookies();
      return cookies.find(({ name }) => name === "taskmigo_session");
    });
  }
}
