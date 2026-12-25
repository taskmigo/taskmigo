import { test, type BrowserContext, type Page } from "@playwright/test";

import { TaskmigoApi } from "./api/taskmigo-api.js";
import type { TaskmigoConfig } from "./config.js";
import { SessionTraffic } from "./session-traffic.js";
import { TaskmigoWeb } from "./web/taskmigo-web.js";

/** The login that the scenarios of this worker process share. */
let login: Awaited<ReturnType<BrowserContext["cookies"]>> = [];

export class Taskmigo {
  readonly api: TaskmigoApi;
  readonly web: TaskmigoWeb;

  constructor(
    readonly page: Page,
    readonly context: BrowserContext,
    private readonly config: TaskmigoConfig,
  ) {
    this.api = new TaskmigoApi(context.request, config.appUrl);
    this.web = new TaskmigoWeb(page, context, config);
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

  /** Returns a source of concurrent requests that use the current login. */
  async sessionTraffic(): Promise<SessionTraffic> {
    return SessionTraffic.from(this.context, this.config.appUrl);
  }

  private async isSignedIn(): Promise<boolean> {
    const response = await this.context.request.get(new URL("/api/auth/session", this.config.appUrl).href);

    return response.ok() && (await response.json()).authenticated === true;
  }
}
