import { test, type BrowserContext, type Page } from "@playwright/test";

import type { Answer, BrowserApi } from "#/sdk/browser-api.ts";
import type { TaskmigoConfig } from "#/sdk/config.ts";
import { Account } from "./account.ts";
import { AuthorizationPage } from "./authorization-page.ts";
import { ListPage } from "./pages/list-page.ts";
import { NewTicketPage } from "./pages/new-ticket-page.ts";
import { TicketPage } from "./pages/ticket-page.ts";
import { TicketTypePage } from "./pages/ticket-type-page.ts";

export class TaskmigoWeb {
  readonly account: Account;
  readonly authorization: AuthorizationPage;
  readonly newTicket: NewTicketPage;
  readonly people: ListPage;
  readonly ticket: TicketPage;
  readonly tickets: ListPage;
  readonly ticketType: TicketTypePage;

  constructor(
    private readonly page: Page,
    context: BrowserContext,
    private readonly config: TaskmigoConfig,
    private readonly api: BrowserApi,
  ) {
    this.account = new Account(page, context);
    this.authorization = new AuthorizationPage(page, config.authorizationOrigin);
    this.newTicket = new NewTicketPage(page);
    this.people = new ListPage(page, "/team/people", "Username");
    this.ticket = new TicketPage(page);
    this.tickets = new ListPage(page, "/work/tickets", "Search by title");
    this.ticketType = new TicketTypePage(page);
  }

  async signIn(): Promise<string> {
    await this.account.open();
    return this.completeSignIn();
  }

  async signInTo(path: string, credentials = this.config.credentials): Promise<void> {
    await this.page.goto(path);
    await this.authorization.signIn(credentials.username, credentials.password, new URL(path, this.config.appUrl).href);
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

  /**
   * Performs an action on the page. Returns the answer of the API to the request that it causes, and what it sent.
   * It cannot read an answer that makes the browser load another document, such as the sign-in page.
   */
  async answerTo<Data = unknown>(
    method: "POST" | "PATCH",
    path: string,
    action: () => Promise<void>,
  ): Promise<Answer<Data> & { sent: unknown }> {
    const url = this.api.url(path);
    const [response] = await Promise.all([
      this.page.waitForResponse((response) => response.request().method() === method && response.url() === url),
      action(),
    ]);

    return {
      status: response.status(),
      headers: response.headers(),
      body: await response.json(),
      sent: response.request().postDataJSON(),
    };
  }
}
