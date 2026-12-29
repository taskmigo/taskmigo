import { test, type BrowserContext, type Page } from "@playwright/test";

import { BrowserApi } from "./browser-api.ts";
import type { TaskmigoConfig } from "./config.ts";
import type { DataFixtures } from "./data-fixture.ts";
import { SessionTraffic } from "./session-traffic.ts";
import { TaskmigoWeb } from "./web/taskmigo-web.ts";

/** The login that the scenarios of this worker process share. */
let login: Awaited<ReturnType<BrowserContext["cookies"]>> = [];

/** Taskmigo in one tab of a browser. */
export class Taskmigo {
  readonly api: BrowserApi;
  readonly web: TaskmigoWeb;

  constructor(
    readonly page: Page,
    readonly context: BrowserContext,
    private readonly config: TaskmigoConfig,
    /** The data of the scenario, which its tabs and browsers share. The browser that started the scenario stores it. */
    readonly data: DataFixtures,
  ) {
    this.api = new BrowserApi(context.request, config.appUrl);
    this.web = new TaskmigoWeb(page, context, config, this.api);
  }

  /**
   * Signs the browser in with the login of this worker, and opens no page. Only a scenario that finds no valid login
   * completes the sign-in flow. A scenario about signing in or about the login itself uses `web.signIn()` instead.
   */
  async signIn(): Promise<string> {
    return test.step("Use the login of this worker", async () => {
      await this.context.addCookies(login);
      if (login.length === 0 || !(await this.isSignedIn())) {
        await this.context.clearCookies();
        await this.web.signIn();
        login = await this.context.cookies();
      }

      return this.config.credentials.username;
    });
  }

  /** Opens another tab of this browser, which shares its login. */
  async openTab(): Promise<Taskmigo> {
    return new Taskmigo(await this.context.newPage(), this.context, this.config, this.data);
  }

  /** Opens the browser of another person, who is not signed in. Close its context at the end. */
  async openBrowser(): Promise<Taskmigo> {
    const context = await this.context.browser()!.newContext({ baseURL: this.config.appUrl.href });

    return new Taskmigo(await context.newPage(), context, this.config, this.data);
  }

  /** Returns a source of concurrent requests that use the current login. */
  async sessionTraffic(): Promise<SessionTraffic> {
    return SessionTraffic.from(this.context, this.config.appUrl);
  }

  private async isSignedIn(): Promise<boolean> {
    const response = await this.context.request.get(new URL("/api/auth/session", this.config.appUrl).href);

    return response.ok() && (await response.json()).authenticated === true;
  }
}
