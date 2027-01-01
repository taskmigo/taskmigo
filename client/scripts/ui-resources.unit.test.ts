import { describe, expect, it } from "vitest";

import { collect, forgotten, unretired } from "./ui-resources.mjs";
import { Features } from "../test/tags";

const page = `export const page = defineUIResource({ id: "tickets.page", label: "Tickets page", context: "organization" });`;

function files(...sources: string[]) {
  return sources.map((source, index) => ({ path: `src/file${index}.tsx`, source }));
}

function renamed(id: string, ...replaces: string[]) {
  return `defineUIResource({ id: "${id}", label: "Work", context: "organization", replaces: ${JSON.stringify(replaces)} });`;
}

function ids(sources: string[], retired: string[] = [], baseRetired: string[] = []) {
  return collect(files(...sources), retired, baseRetired).resources.map((resource) => resource.id);
}

const meta = { requirement: ["AUTHORIZATION-FR-0021"], testcase: ["ACCESS-TC-0187:mdVPRMGQ"] };

describe("UI resource declarations", { tags: [Features.Access, Features.Tooling], meta }, () => {
  it("collects elements, definitions and families, sorted by name", () => {
    const element = `
      export function Edit() {
        return (
          <UIResource id="tickets.detail.actions.edit" label="Edit a Ticket" context="organization" replaces={["tickets.detail.edit"]}>
            <Button />
          </UIResource>
        );
      }`;

    const family = `const fields = defineUIResourceFamily({ id: "tickets.create.custom-fields", label: "Fields of a new Ticket", context: "organization" });`;

    const retired = ["tickets.detail.edit"];
    const manifest = collect(files(page, element, family), retired, []);

    expect(manifest.resources).toEqual([
      {
        id: "tickets.detail.actions.edit",
        label: "Edit a Ticket",
        context: "organization",
        replaces: ["tickets.detail.edit"],
      },
      { id: "tickets.page", label: "Tickets page", context: "organization", replaces: [] },
    ]);

    expect(manifest.families).toEqual([
      { id: "tickets.create.custom-fields", label: "Fields of a new Ticket", context: "organization", replaces: [] },
    ]);

    expect(manifest.version).toMatch(/^[0-9a-f]{64}$/u);
    expect(collect(files(element, family, page), retired, []).version).toBe(manifest.version);
  });

  it("counts an identical repeated declaration once", () => {
    expect(ids([page, page])).toEqual(["tickets.page"]);
  });

  it.each([
    ["a name that is not a literal", `<UIResource id={name} label="L" context="instance" />`, "id must be a literal"],
    ["a spread element", `<UIResource {...declared} />`, "literal"],
    ["capitals", `<UIResource id="Tickets.page" label="L" context="instance" />`, "Tickets.page"],
    ["a single part", `<UIResource id="tickets" label="L" context="instance" />`, "tickets"],
    ["a missing label", `<UIResource id="a.b" context="instance" />`, "label must be a literal"],
    ["an unknown context", `<UIResource id="a.b" label="L" context="team" />`, "context"],
  ])("refuses %s and names the file and line", (_name, source, message) => {
    const file = [{ path: "src/Broken.tsx", source: `const x = 1;\nexport const y = () => ${source};` }];

    expect(() => collect(file, [], [])).toThrow(message);
    expect(() => collect(file, [], [])).toThrow("src/Broken.tsx:2");
  });

  it("refuses one name with two declarations", () => {
    expect(() => ids([page, page.replace("Tickets page", "Another page")])).toThrow("tickets.page");
  });

  it("refuses a retired name in use and a replaced name that is still declared", () => {
    expect(() => ids([page], ["tickets.page"])).toThrow("retired");
    const renamed = `defineUIResource({ id: "work.page", label: "Work", context: "organization", replaces: ["tickets.page"] });`;
    expect(() => ids([page, renamed])).toThrow("tickets.page");
  });

  it.each([
    ["is not in the retired list", "tickets.pgae"],
    ["is not a name", "Tickets"],
  ])("refuses a replaced name that %s, so that its Denies are not lost", (_why, old) => {
    expect(() => ids([renamed("work.page", old)], ["tickets.page", "Tickets"])).toThrow(old);
  });

  it("names the earlier names that a later rename no longer replaces", () => {
    const retired = ["tickets.page", "work.page"];
    const before = collect(files(renamed("work.page", "tickets.page")), ["tickets.page"], []);
    const narrow = collect(files(renamed("items.page", "work.page")), retired, []);
    const whole = collect(files(renamed("items.page", "work.page", "tickets.page")), retired, []);
    const removed = collect(files(), retired, []);
    const dropped = collect(files(renamed("work.page")), ["tickets.page"], []);

    expect(forgotten(before, narrow)).toEqual(["tickets.page"]);
    expect(forgotten(before, dropped)).toEqual(["tickets.page"]);
    expect(forgotten(before, whole)).toEqual([]);
    expect(forgotten(before, removed)).toEqual([]);
  });

  it("refuses a retired list that lost a name", () => {
    expect(() => ids([page], [], ["old.page"])).toThrow("old.page");
  });

  it("names what disappeared without being retired", () => {
    const before = collect(files(page), [], []);
    const after = collect(files(), [], []);

    expect(unretired(before, after, [])).toEqual(["tickets.page"]);
    expect(unretired(before, after, ["tickets.page"])).toEqual([]);
  });
});
