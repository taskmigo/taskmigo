import type { Locator, Page } from "@playwright/test";

import { TicketForm } from "./ticket-form.ts";

/** The page that creates a Ticket. */
export class NewTicketPage extends TicketForm {
  readonly type: Locator;
  readonly create: Locator;

  constructor(page: Page) {
    super(page);
    this.type = page.getByLabel("Ticket type", { exact: true });
    this.create = page.getByRole("button", { name: "Create ticket", exact: true });
  }

  async open(): Promise<void> {
    await this.page.goto("/org/default/tickets/new");
  }

  /** Opens the page and enters the values that every Ticket needs. */
  async fill(typeName: string, title: string): Promise<void> {
    await this.open();
    await this.type.click();
    await this.page.getByRole("option", { name: typeName, exact: true }).click();
    await this.title.fill(title);
    await this.status.fill("Open");
  }
}
