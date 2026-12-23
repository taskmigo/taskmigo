import type { RegisteredTicketField, TicketTemplateField, TicketTemplateVersion } from "./generated/models.js";

const id = (number: number) => "00000000-0000-4000-8000-" + String(number).padStart(12, "0");

const comparable = ["EQ", "NE", "GT", "GTE", "LT", "LTE"] as const;

const priorityOptions = [
  { key: "low", labels: { en: "Low", vi: "Thấp", ja: "低" } },
  { key: "medium", labels: { en: "Medium", vi: "Trung bình", ja: "中" } },
  { key: "high", labels: { en: "High", vi: "Cao", ja: "高" } },
  { key: "critical", labels: { en: "Critical", vi: "Nghiêm trọng" } },
];

const componentOptions = [
  { key: "web", labels: { en: "Web application", vi: "Ứng dụng web" } },
  { key: "mobile", labels: { en: "Mobile application", vi: "Ứng dụng di động" } },
  { key: "api", labels: { en: "Public API" } },
  { key: "documentation", labels: { en: "Documentation", vi: "Tài liệu" } },
];

const field = (
  number: number,
  key: string,
  dataType: NonNullable<RegisteredTicketField["dataType"]>,
  labels: Record<string, string>,
  rest: Partial<RegisteredTicketField> = {},
) => ({
  id: id(number),
  key,
  labels,
  dataType,
  status: "ACTIVE" as const,
  operators: ["EQ", "NE"] as NonNullable<RegisteredTicketField["operators"]>,
  sortable: false,
  nullable: true,
  publishedOptions: [],
  ...rest,
});

/** Active and archived definitions that cover every inspector layout. */
export const registry = [
  field(
    502,
    "components",
    "ENUM",
    { en: "Components", vi: "Thành phần" },
    {
      operators: ["EQ", "NE", "CONTAINS"],
      publishedOptions: componentOptions,
    },
  ),
  field(
    500,
    "description",
    "STRING",
    { en: "Description", vi: "Mô tả", ja: "説明" },
    {
      operators: ["EQ", "NE", "CONTAINS"],
      sortable: true,
    },
  ),
  field(504, "dueDate", "DATE", { en: "Due date", vi: "Hạn chót" }, { operators: [...comparable], sortable: true }),
  field(503, "effort", "NUMBER", { en: "Effort", vi: "Công sức" }, { operators: [...comparable], sortable: true }),
  field(801, "legacy", "UUID", { en: "Legacy reference" }, { status: "ARCHIVED" }),
  field(
    501,
    "priority",
    "ENUM",
    { en: "Priority", ja: "優先度" },
    {
      operators: ["EQ", "NE", "CONTAINS"],
      publishedOptions: priorityOptions,
    },
  ),
  field(505, "verified", "BOOLEAN", { en: "Verified", vi: "Đã xác minh" }),
] satisfies RegisteredTicketField[];

const member = (key: string, rest: Partial<TicketTemplateField> = {}): TicketTemplateField => {
  const registered = registry.find((item) => item.key === key);
  if (!registered) throw new Error("Unknown visual fixture field " + key);
  return {
    fieldId: registered.id,
    key,
    labels: registered.labels,
    dataType: registered.dataType,
    required: false,
    constraints: {},
    ...rest,
  };
};

export const bugTemplates = [
  {
    id: id(220),
    version: 1,
    status: "SUPERSEDED",
    activatedAt: "2026-11-24T08:15:00Z",
    supersededAt: "2026-12-18T10:24:00Z",
    fields: [member("description"), member("priority", { constraints: { options: priorityOptions } })],
  },
  {
    id: id(221),
    version: 2,
    status: "ACTIVE",
    activatedAt: "2026-12-18T10:24:00Z",
    fields: [
      member("description", { constraints: { maxLength: 4000 } }),
      member("priority", { required: true, constraints: { options: priorityOptions.slice(0, 3) } }),
      member("components", { constraints: { options: componentOptions, multiple: true } }),
      member("effort", { constraints: { minimum: 0, maximum: 80 } }),
      member("dueDate"),
    ],
  },
] satisfies TicketTemplateVersion[];

/** Values of a Bug on the current version, with one single and one multiple selection. */
export const bugValues = {
  description: "The sign-in page only says “Error” and gives no next step.",
  priority: "high",
  components: ["web", "api"],
  effort: 5,
  dueDate: "2026-12-31",
};
