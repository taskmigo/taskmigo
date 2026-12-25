import { test, type BrowserContext, type Page } from "@playwright/test";

import type { TaskmigoConfig } from "../config.js";
import { Account } from "./account.js";
import { AuthorizationPage } from "./authorization-page.js";

export class TaskmigoWeb {
  readonly account: Account;
  readonly authorization: AuthorizationPage;

  constructor(
    readonly page: Page,
    readonly context: BrowserContext,
    private readonly config: TaskmigoConfig,
  ) {
    this.account = new Account(page, context);
    this.authorization = new AuthorizationPage(page, config.authorizationOrigin);
  }

  async signIn(): Promise<string> {
    await this.account.open();
    return this.completeSignIn();
  }

  async signInTo(path: string): Promise<void> {
    await this.page.goto(path);
    await this.authorization.signIn(
      this.config.credentials.username,
      this.config.credentials.password,
      new URL(path, this.config.appUrl).href,
    );
  }

  async completeSignIn(): Promise<string> {
    return test.step(`Complete sign in as ${this.config.credentials.username}`, async () => {
      await this.authorization.signIn(
        this.config.credentials.username,
        this.config.credentials.password,
        new URL("/overview", this.config.appUrl).href,
      );
      await this.account.expectSignedIn(this.config.credentials.username);
      return this.config.credentials.username;
    });
  }
}
