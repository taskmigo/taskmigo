import type { Locator, Page } from "@playwright/test";

/** The page that shows a Ticket Type, and the panel that creates one. */
export class TicketTypePage {
  readonly key: Locator;
  readonly name: Locator;
  readonly create: Locator;
  readonly save: Locator;
  readonly fieldPicker: Locator;
  readonly fieldSearch: Locator;

  constructor(private readonly page: Page) {
    this.key = page.getByLabel("Key", { exact: true });
    this.name = page.getByLabel("Name", { exact: true });
    // The button of the list opens the panel, and then creates the Type.
    this.create = page.getByRole("button", { name: "Create ticket type", exact: true });
    this.save = page.getByRole("button", { name: "Save changes", exact: true });
    this.fieldPicker = page.getByRole("dialog", { name: "Add fields" });
    this.fieldSearch = this.fieldPicker.getByLabel("Search by name or key");
  }

  async open(id: string): Promise<void> {
    await this.page.goto("/org/default/ticket-types/" + id);
  }

  async startCreating(): Promise<void> {
    await this.page.goto("/org/default/ticket-types");
    await this.create.click();
  }

  async saveStatus(status: "Active" | "Retired"): Promise<void> {
    await this.page.getByLabel("Status", { exact: true }).click();
    await this.page.getByRole("option", { name: status, exact: true }).click();
    await this.save.click();
  }

  async openTemplates(): Promise<void> {
    await this.page.getByRole("tab", { name: "Templates" }).click();
  }

  async openFieldPicker(): Promise<void> {
    await this.page.getByRole("button", { name: "Add field", exact: true }).click();
  }

  /** Adds the only Field that the search finds under this name. */
  async addField(key: string, name: RegExp): Promise<void> {
    await this.openFieldPicker();
    await this.fieldSearch.fill(key);
    await this.fieldPicker.getByRole("checkbox", { name }).click();
    await this.fieldPicker.getByRole("button", { name: "Add 1 field", exact: true }).click();
  }
}
