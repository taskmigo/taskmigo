import type { AppPage } from "@taskmigo/protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "./AppPageView.tsx";

const header = { component: "PageHeader", props: { title: "Roles", description: "All roles" } };

const table = {
  component: "ResourceTable",
  data: "$data.roles",
  props: { columns: [{ field: "code", label: "Code" }] },
};

const data = { roles: { operation: "roles.list" } };

function render(definition: AppPage["definition"], operations = ["roles.list"], parameters: AppPage["params"] = {}) {
  const page = {
    app: "access",
    version: "1.0.0",
    id: "roles",
    title: "Roles",
    operations,
    definition,
    messages: {},
    parents: [],
    params: parameters,
  };

  const { title, blocks } = renderPage(page, { locale: "en", userId: "ada", renderTitle: () => "Title" });

  return { titled: title !== undefined, blocks: blocks.map((block) => block !== undefined) };
}

describe("renderPage", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("draws each block", () => {
    expect(render({ data, layout: [header, table] })).toEqual({ titled: true, blocks: [true, true] });
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ["an unknown component", { ...table, component: "Script" }],
    ["an inherited name", { ...table, component: "constructor" }],
    ["an unknown prop", { ...table, props: { ...table.props, onClick: "x" } }],
    ["a missing prop", { ...table, props: {} }],
    ["missing data", { component: table.component, props: table.props }],
    ["an unknown translation", { ...header, props: { title: "$t(missing)", description: "" } }],
  ])("keeps the other blocks when one has %s", (_, broken) => {
    expect(render({ data, layout: [header, broken] })).toEqual({ titled: true, blocks: [true, false] });
    expect(console.error).toHaveBeenCalledOnce();
  });

  it("refuses an operation that does not list rows", () => {
    const source = { roles: { operation: "roles.get" } };

    expect(render({ data: source, layout: [header, table] }, ["roles.get"])).toEqual({
      titled: true,
      blocks: [true, false],
    });
  });

  it("gives a screen about one record its parameter and lets it name the page", () => {
    const layout = [{ component: "TicketDetail", props: { id: "$params.ticketId" } }];

    expect(render({ layout }, [], { ticketId: "42" })).toEqual({ titled: false, blocks: [true] });
    expect(render({ layout }, [], {})).toEqual({ titled: true, blocks: [false] });
  });

  it.each([
    ["an operation that the manifest does not declare", { data, layout: [table] }, []],
    ["an unknown data source", { data: {}, layout: [table] }, ["roles.list"]],
    ["an unknown key", { data, layout: [header], script: "x" }, ["roles.list"]],
  ])("shows nothing of a page with %s", (_, definition, operations) => {
    expect(render(definition, operations)).toEqual({ titled: true, blocks: [false] });
  });
});
