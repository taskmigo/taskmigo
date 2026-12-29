import { expect } from "@playwright/test";

import type { BrowserApi } from "./browser-api.ts";
import type { Created, CreateTicketFieldRequest, Ticket, TicketDetail, TicketField, TicketType } from "./contract.ts";

/** Values with a name, which a scenario uses to refer to them. A key, code or username starts with that name. */
interface DataFixture<
  Field extends string = string,
  Type extends string = string,
  TicketName extends string = string,
  User extends string = string,
  Group extends string = string,
> {
  fields?: Record<Field, { label: string; dataType: CreateTicketFieldRequest["dataType"] }>;
  type?: {
    name: Type;
    fields?: Partial<Record<NoInfer<Field>, { required?: boolean; constraints?: object }>>;
  };
  /** They have the Type of the fixture, or else the Type "Task" that every installation has. */
  tickets?: Record<
    TicketName,
    { title: string; status?: string; customFields?: Partial<Record<NoInfer<Field> | "description", unknown>> }
  >;
  users?: Record<User, { firstName: string; lastName: string }>;
  groups?: Record<Group, { displayName: string }>;
}

export function defineFixture<
  const Field extends string = never,
  const Type extends string = never,
  const TicketName extends string = never,
  const User extends string = never,
  const Group extends string = never,
>(fixture: DataFixture<Field, Type, TicketName, User, Group>) {
  return fixture;
}

/** One result for each name. */
type Each<Values, Result> = { [Name in keyof NonNullable<Values>]: Result };

/** The result for the Type of a fixture, and nothing when the fixture defines no Type. */
type OfType<Fixture extends DataFixture, Result> = [NonNullable<Fixture["type"]>["name"]] extends [never]
  ? undefined
  : Result;

/** The ID of nothing. */
export const unknownId = "00000000-0000-4000-8000-000000000000";

/** The data fixtures of one scenario. All scenarios share one database, so each uses copies that no other one uses. */
export class DataFixtures {
  /** Ends every title, name, key, code and username that this worker loads. A worker runs one scenario at a time. */
  readonly workerCode: string;

  /** Ends the same values of a copy that belongs to this scenario alone. */
  readonly scenarioCode = crypto.randomUUID().slice(0, 8);

  constructor(
    private readonly api: BrowserApi,
    workerIndex: number,
  ) {
    this.workerCode = "w" + String(workerIndex + 1).padStart(2, "0");
  }

  /**
   * Makes the database hold a fixture, however often it is loaded: takes back what scenarios changed, and creates only
   * what is missing. A User keeps a password, settings and access, so a scenario that gives one creates its User.
   */
  async load<Fixture extends DataFixture>(fixture: Fixture) {
    return new Store(this.api, true).put(fixture, this.workerCode);
  }

  /**
   * Stores a new copy, which stays in the database. Use it only for a scenario that does what the server cannot take
   * back, such as archiving a Field, deleting a User or giving one a password or access.
   */
  async create<Fixture extends DataFixture>(fixture: Fixture) {
    return new Store(this.api, false).put(fixture, this.scenarioCode);
  }

  /** Returns the values of a new copy and stores nothing, for a scenario that enters them itself. */
  values<Fixture extends DataFixture>(fixture: Fixture) {
    return copyOf(fixture, this.scenarioCode);
  }
}

/** Stores copies of fixtures. */
class Store {
  constructor(
    private readonly api: BrowserApi,
    /** Whether the database can hold the copy already. */
    private readonly reuse: boolean,
  ) {}

  async put<Fixture extends DataFixture>(fixture: Fixture, code: string) {
    const copy = copyOf(fixture, code);
    const registered = this.reuse && fixture.fields ? await this.api.get<TicketField[]>("ticket-fields") : [];
    const fields = await storeEach(copy.fields, (field) => this.putField(field, registered));
    const type = copy.type && (await this.putType(copy.type, Object.values(fields)));
    const ticketType = type ?? (fixture.tickets && (await this.installedType()));

    return {
      fields,
      type: type as OfType<Fixture, TicketType>,
      tickets: await storeEach(copy.tickets, (ticket) => this.putTicket(ticket, ticketType!)),
      users: await storeEach(copy.users, async (user) => {
        const { username, ...profile } = user;
        const query = { filterBy: `object.username == "${username}"` };

        return { ...user, ...(await this.putValues("users", query, profile, { username })) };
      }),
      groups: await storeEach(copy.groups, async (group) => {
        const { code, displayName } = group;
        const query = { filterBy: `object.code == "${code}"` };
        const values = { displayName, groupIds: [], roleIds: [] };

        return { ...group, ...(await this.putValues("groups", query, values, { code })) };
      }),
    };
  }

  private async putField(field: FieldCopy, registered: TicketField[]): Promise<TicketField> {
    const stored =
      registered.find(({ key }) => key === field.key) ?? (await this.api.post<TicketField>("ticket-fields", field));
    expect(
      stored,
      `The database holds another definition of the Field ${field.key}. Give a new definition a new name.`,
    ).toMatchObject(field);

    return stored;
  }

  private async putType(type: TypeCopy, fields: TicketField[]): Promise<TicketType> {
    const registered = this.reuse ? await this.api.get<TicketType[]>("ticket-types") : [];
    const stored =
      registered.find(({ key }) => key === type.key) ??
      (await this.api.post<TicketType>("ticket-types", {
        ...type,
        fields: Object.entries(type.fields).map(([key, rules]) => ({
          ...rules,
          fieldId: fields.find((field) => field.key === key)!.id,
        })),
      }));
    const { name, status, currentTemplate } = stored;
    expect(
      {
        name,
        status,
        fields: Object.fromEntries(
          currentTemplate.fields.map(({ key, required, constraints }) => [key, { required, constraints }]),
        ),
      },
      `The database holds another definition of the Type ${type.key}. Give a new definition a new name.`,
    ).toEqual({ name: type.name, status: "ACTIVE", fields: type.fields });

    return stored;
  }

  private async installedType(): Promise<TicketType> {
    const task = (await this.api.get<TicketType[]>("ticket-types")).find(({ key }) => key === "task");
    expect(task, "Every installation has the Ticket Type Task").toBeDefined();

    return task!;
  }

  private async putTicket({ customFields, ...ticket }: TicketCopy, type: TicketType): Promise<Ticket> {
    const { id: ticketTypeId, currentTemplate } = type;
    const noValues = Object.fromEntries(currentTemplate.fields.map(({ key }) => [key, null]));
    const { id } = await this.putValues(
      "tickets",
      // Finds the Ticket also when a scenario added to its title.
      { ticketTypeId, filterBy: `contains(object.title, "${ticket.title}")` },
      { ...ticket, customFields: { ...noValues, ...customFields } },
      { ticketTypeId, expectedTemplateVersionId: currentTemplate.id },
    );

    return (await this.api.get<TicketDetail>(`tickets/${id}`)).ticket;
  }

  /** Gives what the query finds these values, or creates it. An identity is what cannot change afterwards. */
  private async putValues(
    path: string,
    query: Record<string, string>,
    values: object,
    identity: object,
  ): Promise<Created> {
    const [stored] = this.reuse ? await this.api.get<Created[]>(path, query) : [];
    if (!stored) return this.api.post(path, { ...identity, ...values });
    await this.api.patch(`${path}/${stored.id}`, values);

    return { id: stored.id };
  }
}

/** The values of a fixture, with a code at the end of everything that has to differ between copies. */
interface Copy<Fixture extends DataFixture> {
  fields: Each<Fixture["fields"], FieldCopy>;
  type: OfType<Fixture, TypeCopy>;
  tickets: Each<Fixture["tickets"], TicketCopy>;
  users: Each<Fixture["users"], { username: string; firstName: string; lastName: string; emails: string[] }>;
  groups: Each<Fixture["groups"], { code: string; displayName: string }>;
}

type FieldCopy = {
  key: string;
  labels: { en: string };
  dataType: CreateTicketFieldRequest["dataType"];
};

type TypeCopy = {
  key: string;
  name: string;
  fields: Record<string, { required: boolean; constraints: object }>;
};

type TicketCopy = {
  title: string;
  status: string;
  customFields: Record<string, unknown>;
};

function copyOf<Fixture extends DataFixture>(fixture: Fixture, code: string): Copy<Fixture>;
function copyOf({ fields, type, tickets, users, groups }: DataFixture, code: string) {
  const key = (name: string) => `${name}_${code}`;
  const fieldKey = (name: string) => (fields && name in fields ? key(name) : name);

  return {
    fields: mapEach(fields, ({ label, dataType }, name) => ({ key: key(name), labels: { en: label }, dataType })),
    type: type && {
      key: key(type.name.toLowerCase().replaceAll(" ", "_")),
      name: `${type.name} ${code}`,
      fields: Object.fromEntries(
        Object.entries(type.fields ?? {}).map(([name, { required = false, constraints = {} } = {}]) => [
          key(name),
          { required, constraints },
        ]),
      ),
    },
    tickets: mapEach(tickets, ({ title, status = "Open", customFields = {} }) => ({
      title: `${title} ${code}`,
      status,
      customFields: Object.fromEntries(Object.entries(customFields).map(([name, value]) => [fieldKey(name), value])),
    })),
    users: mapEach(users, (user, name) => ({ ...user, username: key(name), emails: [key(name) + "@example.com"] })),
    groups: mapEach(groups, ({ displayName }, name) => ({ code: key(name), displayName: `${displayName} ${code}` })),
  };
}

function mapEach<Value, Result>(values: Record<string, Value> = {}, map: (value: Value, name: string) => Result) {
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, map(value, name)]));
}

/** Stores one value after the other, so that a list shows them in the order of the fixture. */
async function storeEach<Values extends object, Result>(
  values: Values,
  store: (value: Values[keyof Values]) => Promise<Result>,
) {
  const stored = {} as Each<Values, Result>;
  for (const name in values) {
    stored[name] = await store(values[name]);
  }

  return stored;
}
