import { expect, test } from "vitest";
import { visibleStatements, type Statement } from "./effective-statements-view.ts";
import { Features } from "../../../../../test/tags";

const statements: Statement[] = [
  { code: "ticket_update_object_allow", description: "Allows updating Tickets." },
  { code: "legacy_export_request" },
  { code: "ticket_create_request", description: "Lets a person create Tickets." },
];

const firstPage = { pageIndex: 0, pageSize: 2 };

test(
  "filters by code or description, ignoring case",
  { tags: [Features.Access, Features.People], meta: { requirement: ["USER-UI-0004"] } },
  () => {
    const byCode = visibleStatements(statements, [{ id: "code", value: "TICKET_" }], [], {
      ...firstPage,
      pageSize: 10,
    });

    const byDescription = visibleStatements(statements, [{ id: "description", value: "create" }], [], firstPage);

    expect(byCode.total).toBe(2);
    expect(byDescription.page.map((item) => item.code)).toEqual(["ticket_create_request"]);
  },
);

test(
  "sorts by the chosen column in either direction",
  { tags: [Features.Access, Features.People], meta: { requirement: ["USER-UI-0004"] } },
  () => {
    const ascending = visibleStatements(statements, [], [{ id: "code", desc: false }], { ...firstPage, pageSize: 10 });
    const descending = visibleStatements(statements, [], [{ id: "code", desc: true }], { ...firstPage, pageSize: 10 });

    expect(ascending.page.map((item) => item.code)).toEqual([
      "legacy_export_request",
      "ticket_create_request",
      "ticket_update_object_allow",
    ]);

    expect(descending.page[0]?.code).toBe("ticket_update_object_allow");
  },
);

test(
  "pages the filtered and sorted set",
  { tags: [Features.Access, Features.People], meta: { requirement: ["USER-UI-0004"] } },
  () => {
    const second = visibleStatements(statements, [], [{ id: "code", desc: false }], { pageIndex: 1, pageSize: 2 });

    expect(second.total).toBe(3);
    expect(second.page.map((item) => item.code)).toEqual(["ticket_update_object_allow"]);
  },
);
