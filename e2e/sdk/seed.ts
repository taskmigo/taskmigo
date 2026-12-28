import { expect } from "@playwright/test";

import type { BrowserApi } from "./browser-api.js";
import type {
  CreateTicketRequest,
  CreateTicketTypeRequest,
  CreateUserRequest,
  Ticket,
  TicketField,
  TicketType,
} from "./contract.js";

/** Returns a key that no other scenario uses. */
export function uniqueKey(prefix: string): string {
  return prefix + "_" + crypto.randomUUID().replaceAll("-", "");
}

/** Creates through the API what a scenario needs before it starts. State only what matters to the scenario. */
export class Seed {
  constructor(private readonly api: BrowserApi) {}

  async field(dataType: string, { label = dataType, key = uniqueKey("field") } = {}): Promise<TicketField> {
    return this.api.post("ticket-fields", { key, labels: { en: label }, dataType });
  }

  async ticketType({ key = uniqueKey("type"), ...type }: Partial<CreateTicketTypeRequest> = {}): Promise<TicketType> {
    return this.api.post("ticket-types", { key, name: key, fields: [], ...type });
  }

  /** Returns the Type "Task", which every installation has. */
  async taskType(): Promise<TicketType> {
    const type = (await this.api.get<TicketType[]>("ticket-types")).find(({ key }) => key === "task");
    expect(type).toBeDefined();

    return type!;
  }

  /** Creates a Ticket for the current Template of the Type. */
  async ticket(type: TicketType, ticket: Partial<CreateTicketRequest> = {}): Promise<Ticket> {
    return this.api.post("tickets", {
      ticketTypeId: type.id,
      expectedTemplateVersionId: type.currentTemplate.id,
      title: uniqueKey("ticket"),
      status: "Open",
      ...ticket,
    });
  }

  async user(user: Partial<CreateUserRequest> = {}): Promise<{ id: string }> {
    return this.api.post("users", { username: uniqueKey("user"), firstName: "Test", lastName: "User", ...user });
  }
}
