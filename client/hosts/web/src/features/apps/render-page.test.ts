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

const form = {
  component: "Form",
  props: {
    title: "Add",
    description: "Add a person",
    icon: "user-plus",
    submitLabel: "Add",
    submittingLabel: "Adding",
    cancelLabel: "Cancel",
    failed: "Failed",
    sections: [{ title: "Profile", fields: [{ name: "username", type: "text", label: "Username" }] }],
  },
  on: { submit: "create", cancel: "leave" },
};

const actions = {
  leave: { navigate: { page: "roles" } },
  create: {
    call: "users.create",
    input: { username: "$form.username" },
    onSuccess: { navigate: { page: "role", params: { roleId: "$result.id" } } },
    onError: { "409": "Taken", default: "Try again" },
  },
};

const person = { person: { operation: "users.get", input: { id: "$params.personId" } } };

const record = {
  data: "$data.person",
  title: "displayName",
  loading: "Loading",
  failed: "Failed",
  unavailable: { title: "Not available", description: "" },
};

const details = {
  component: "DetailList",
  data: "$data.person",
  props: { title: "Profile", fields: [{ field: "username", label: "Username" }] },
};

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
    pages: { roles: "/access/roles", role: "/access/roles/{roleId}" },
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

  it.each([
    ["an operation that the manifest does not declare", { data, layout: [table] }, []],
    ["an unknown data source", { data: {}, layout: [table] }, ["roles.list"]],
    ["an unknown key", { data, layout: [header], script: "x" }, ["roles.list"]],
  ])("shows nothing of a page with %s", (_, definition, operations) => {
    expect(render(definition, operations)).toEqual({ titled: true, blocks: [false] });
  });

  it("draws a form whose actions fit its fields, its operation and the pages of the app", () => {
    expect(render({ actions, layout: [form] }, ["users.create"])).toEqual({ titled: true, blocks: [true] });
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ["a field that the form does not have", { username: "$form.email" }],
    ["a value that the operation does not accept", { login: "$form.username" }],
  ])("refuses a form that sends %s", (_, input) => {
    const changed = { ...actions, create: { ...actions.create, input } };

    expect(render({ actions: changed, layout: [form] }, ["users.create"]).blocks).toEqual([false]);
  });

  it.each([
    ["to an unknown page", { leave: { navigate: { page: "people" } } }],
    ["without a parameter of the address", { leave: { navigate: { page: "role" } } }],
    ["with an unknown action", { create: actions.create }],
  ])("refuses a page that navigates %s", (_, changed) => {
    const broken = { create: actions.create, ...changed };

    expect(render({ actions: broken, layout: [header, form] }, ["users.create"]).blocks).toEqual([false]);
  });

  it("names a page about one record after the record", () => {
    expect(render({ data: person, record, layout: [details] }, ["users.get"], { personId: "42" })).toEqual({
      titled: false,
      blocks: [true],
    });
  });

  it("lets a block read a record of its own", () => {
    expect(render({ data: person, layout: [details] }, ["users.get"], { personId: "42" }).blocks).toEqual([true]);
  });

  it("refuses the heading of a record on a page without one", () => {
    const heading = { component: "RecordHeader", data: "$data.person", props: { title: "displayName" } };

    const alone = { data: person, layout: [heading] };

    expect(render({ ...alone, record }, ["users.get"], { personId: "42" }).blocks).toEqual([true]);
    expect(render(alone, ["users.get"], { personId: "42" }).blocks).toEqual([false]);
  });

  const press = { component: "Button", props: { label: "Go" }, on: { press: "leave" } };

  it.each([
    ["without an action", { ...press, on: {} }],
    ["that calls an operation without a form", { ...press, on: { press: "create" } }],
    [
      "that depends on a record that the page does not have",
      {
        ...press,
        props: { label: "Go", visible: { field: "status", in: ["ACTIVE"] } },
      },
    ],
  ])("refuses a button %s", (_, block) => {
    expect(render({ actions, layout: [press, block] }, ["users.create"]).blocks).toEqual([true, false]);
  });

  const show = { ...press, on: { press: "edit" } };

  it.each([
    ["names", "edit", true],
    ["does not name", "history", false],
  ])("draws a button that shows a view by whether the page %s it", (_, view, drawn) => {
    const layout = [
      { ...show, view: "read" },
      { ...header, view: "edit" },
    ];

    const { blocks } = render({ actions: { edit: { show: view } }, layout });

    expect(blocks).toEqual(drawn ? [true, true] : [false]);
  });

  const confirm = { title: "Sure?", description: "", submitLabel: "", submittingLabel: "", cancelLabel: "" };

  it.each([
    ["asks first", { confirm }, true],
    ["does not ask", {}, false],
    ["needs a value of a form", { confirm, input: { id: "$form.id" } }, false],
  ])("draws a button for an operation by whether it %s", (_, changed, drawn) => {
    const archive = { call: "users.delete", input: { id: "42" }, ...changed };

    expect(render({ actions: { leave: archive }, layout: [press] }, ["users.delete"]).blocks).toEqual([drawn]);
  });

  it("refuses to read a version that nothing chooses", () => {
    const source = { roles: { operation: "roles.get", input: { id: "$version.id" } } };

    expect(render({ data: source, layout: [{ ...details, data: "$data.roles" }] }, ["roles.get"]).blocks).toEqual([
      false,
    ]);
  });

  it.each([
    ["accepts its input", { id: "$row.id" }, true],
    ["does not know a value of its input", { name: "$row.id" }, false],
    ["gets values of a form", { id: "$form.id" }, false],
  ])("draws a button for the selected rows by whether the operation %s", (_, input, drawn) => {
    const remove = {
      each: "$selection",
      call: "users.delete",
      input,
      confirm: { title: "Delete?", description: "", list: "", submitLabel: "", submittingLabel: "" },
      report: { done: "", partial: "", summary: "", list: "", reasons: { default: "Failed" } },
    };

    expect(render({ actions: { leave: remove }, layout: [press] }, ["users.delete"]).blocks).toEqual([drawn]);
  });

  it.each([
    ["a card field without a column", { card: { title: "displayName" } }],
    ["a search that the operation does not have", { search: { filters: "where" } }],
    ["a link to an unknown page", { columns: [{ field: "code", label: "Code", link: { page: "nowhere" } }] }],
  ])("refuses a table with %s", (_, wrong) => {
    const broken = { ...table, props: { ...table.props, ...wrong } };

    expect(render({ data, layout: [table, broken] }).blocks).toEqual([true, false]);
  });

  it.each([
    ["data", { ...header, data: "$data.roles" }],
    ["actions", { ...header, on: { press: "leave" } }],
    ["slots", { ...table, slots: { actions: [header] } }],
    ["an unknown slot", { ...header, slots: { footer: [header] } }],
  ])("refuses %s that the component does not use", (_, block) => {
    expect(render({ data, actions: { leave: actions.leave }, layout: [block] }).blocks).toEqual([false]);
  });
});
