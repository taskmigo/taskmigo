import type { PlaygroundAttribute, PlaygroundOperation, RegisteredField } from "@taskmigo/protocol";
import { attributeCatalog, type NamedTemplate } from "./attributes.ts";

const attribute = (
  path: string,
  valueType: PlaygroundAttribute["valueType"],
  nullable = false,
  operators = ["EQ", "NE"],
): PlaygroundAttribute => ({ path, valueType, nullable, operators, values: [] });

const ticketAttributes = [
  attribute("createdBy", "UUID"),
  attribute("customerImpact", "BOOLEAN", true),
  attribute("dueDate", "DATE", true, ["EQ", "NE", "LT"]),
  attribute("severity", "ENUM", true),
  attribute("status", "STRING"),
  attribute("tags", "ENUM", true, ["CONTAINS"]),
  attribute("ticketTypeId", "UUID"),
  attribute("title", "STRING", false, ["CONTAINS", "EQ", "NE"]),
];

/** A small API: Tickets have custom Fields, Users share only `status`, and creating a Role has no resource. */
export const operations: PlaygroundOperation[] = [
  { method: "GET", path: "/api/v0/tickets", organization: "DEFAULT", attributes: ticketAttributes },
  { method: "PATCH", path: "/api/v0/tickets/{ticketId}", organization: "DEFAULT", attributes: ticketAttributes },
  {
    method: "GET",
    path: "/api/v0/users",
    organization: "NONE",
    attributes: [attribute("status", "STRING"), attribute("username", "STRING")],
  },
  { method: "GET", path: "/api/v0/users/search", organization: "NONE", attributes: [] },
  { method: "GET", path: "/api/v0/users/{id}", organization: "NONE", attributes: [attribute("username", "STRING")] },
  { method: "POST", path: "/api/v0/roles", organization: "OPTIONAL", attributes: [] },
];

const option = (key: string, en: string) => ({ key, labels: { en } });
const severities = [option("critical", "Critical"), option("high", "High"), option("low", "Low")];
const tags = [option("api", "API"), option("ui", "Interface")];

const field = (key: string, en: string, dataType: RegisteredField["dataType"], publishedOptions = [] as typeof tags) =>
  ({ id: key, key, labels: { en }, dataType, status: "ACTIVE", publishedOptions }) satisfies RegisteredField;

export const fields: RegisteredField[] = [
  field("severity", "Severity", "ENUM", [...severities, option("urgent", "Urgent")]),
  field("customerImpact", "Customer impact", "BOOLEAN"),
  field("dueDate", "Due date", "DATE"),
  field("tags", "Tags", "ENUM", tags),
];

/** An older version, from before `customerImpact` and without the `urgent` option. */
export const incident2: NamedTemplate = {
  name: "incident@2",
  fields: [
    {
      fieldId: "severity",
      key: "severity",
      labels: { en: "Severity" },
      dataType: "ENUM",
      required: true,
      constraints: { options: severities },
    },
    {
      fieldId: "tags",
      key: "tags",
      labels: { en: "Tags" },
      dataType: "ENUM",
      required: false,
      constraints: { options: tags, multiple: true },
    },
  ],
};

export const catalogOf = (template?: NamedTemplate) =>
  attributeCatalog({ fields, template, text: ({ en }) => en, typeName: (type) => type, requiredName: "required" });
