import { test, type BrowserContext, type Page } from "@playwright/test";

import type { Answer, BrowserApi } from "#/sdk/browser-api.ts";
import type { TaskmigoConfig, TaskmigoCredentials } from "#/sdk/config.ts";
import { Account } from "./account.ts";
import { AuthorizationPage } from "./pages/authorization-page.ts";
import { ListPage } from "./pages/list-page.ts";
import { NewTicketPage } from "./pages/new-ticket-page.ts";
import { TicketPage } from "./pages/ticket-page.ts";
import { TicketTypePage } from "./pages/ticket-type-page.ts";

interface SignIn {
  /** The page to open. */
  to?: string;
  /** The System User by default. */
  credentials?: TaskmigoCredentials;
}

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
    this.people = new ListPage(page, "/instance/users", "Username");
    this.ticket = new TicketPage(page);
    this.tickets = new ListPage(page, "/org/default/tickets", "Search by title");
    this.ticketType = new TicketTypePage(page);
  }

  /** Opens a page of the workspace as a visitor and signs in to reach it. Returns the username. */
  async signIn(options: SignIn = {}): Promise<string> {
    await this.account.open(options.to);
    return this.completeSignIn(options);
  }

  /** Does the same when the sign-in form is open already. */
  async completeSignIn({ to = "/overview", credentials = this.config.credentials }: SignIn = {}): Promise<string> {
    const { username, password } = credentials;

    return test.step(`Complete sign in as ${username}`, async () => {
      await this.authorization.signIn(username, password, new URL(to, this.config.appUrl).href);
      await this.account.expectSignedIn(username);
      return username;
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
