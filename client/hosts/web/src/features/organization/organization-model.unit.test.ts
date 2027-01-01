import type { Organization } from "@taskmigo/protocol";
import { expect, test } from "vitest";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import {
  keyFromName,
  matchesOrganization,
  organizationFailure,
  organizationTree,
  possibleParents,
  validKey,
} from "./organization-model.ts";
import { Features } from "../../../../../test/tags";

const organization = (id: string, parentId?: string, change: Partial<Organization> = {}): Organization => ({
  id,
  key: id,
  name: id,
  parentId,
  status: "ACTIVE",
  ...change,
});

const ids = (nodes: readonly { organization: Organization }[]) => nodes.map((node) => node.organization.id);

test(
  "organizations follow their parent and are ordered by name below it",
  { tags: [Features.Organizations], meta: { requirement: ["WORKSPACE-UI-0010", "WORKSPACE-UI-0011"] } },
  () => {
    const tree = organizationTree(
      [
        organization("b-child", "b"),
        organization("b"),
        organization("same-2", "a", { name: "Same" }),
        organization("same-1", "a", { name: "Same" }),
        organization("a", undefined, { name: "Ánh Dương" }),
        organization("d", "a", { name: "Đà Nẵng" }),
      ],
      "vi",
    );

    expect(tree.map((node) => [node.organization.id, node.level, node.path, node.parent])).toEqual([
      ["a", 1, "Ánh Dương", undefined],
      ["d", 2, "Ánh Dương / Đà Nẵng", "Ánh Dương"],
      ["same-1", 2, "Ánh Dương / Same", "Ánh Dương"],
      ["same-2", 2, "Ánh Dương / Same", "Ánh Dương"],
      ["b", 1, "b", undefined],
      ["b-child", 2, "b / b-child", "b"],
    ]);
  },
);

test(
  "a name is found with and without accents, and a key by any part",
  { tags: [Features.Organizations], meta: { requirement: ["WORKSPACE-UI-0010"] } },
  () => {
    const found = organization("dn-01", undefined, { name: "Đà Nẵng" });

    expect(["da nang", " ĐÀ ", "n-0"].map((search) => matchesOrganization(found, search))).toEqual([true, true, true]);
    expect(matchesOrganization(found, "hue")).toBe(false);
  },
);

test.each([
  ["Đà Nẵng Office", "da-nang-office"],
  ["  R&D -- 2026! ", "r-d-2026"],
  ["日本", ""],
  [`${"a".repeat(99)} b`, "a".repeat(99)],
])(
  "the name %j suggests the key %j",
  { tags: [Features.Organizations], meta: { requirement: ["WORKSPACE-UI-0011"] } },
  (name, key) => {
    expect(keyFromName(name)).toBe(key);
  },
);

test(
  "a key is accepted as the server would normalize it",
  { tags: [Features.Organizations], meta: { requirement: ["WORKSPACE-BR-0001"] } },
  () => {
    expect(["acme", " ACME-1 ", "a".repeat(100)].map((key) => validKey(key))).toEqual([true, true, true]);
    expect(["", "a--b", "-a", "a b", "đ", "a".repeat(101)].some((key) => validKey(key))).toBe(false);
  },
);

test(
  "only organizations that can become the parent are offered",
  {
    tags: [Features.Organizations],
    meta: { testcase: ["WORKSPACE-TC-0181:-9pzrv9Z"], requirement: ["WORKSPACE-UI-0011", "WORKSPACE-BR-0003"] },
  },
  () => {
    const group = organization("group");

    const tree = organizationTree(
      [
        organization("l1"),
        organization("l2", "l1"),
        organization("l3", "l2"),
        organization("l4", "l3"),
        organization("l5", "l4"),
        group,
        organization("group-child", "group", { status: "ARCHIVED" }),
        organization("old", undefined, { status: "ARCHIVED" }),
      ],
      "en",
    );

    // Level six is not offered, neither for a new organization nor for one that takes an archived child along.
    expect(ids(possibleParents(tree))).toEqual(["group", "l1", "l2", "l3", "l4"]);
    expect(ids(possibleParents(tree, group))).toEqual(["l1", "l2", "l3"]);
    expect(ids(possibleParents(tree, organization("l3", "l2")))).toEqual(["group", "l1", "l2"]);
  },
);

test(
  "a refused change is explained by the organizations as they are now",
  { tags: [Features.Organizations], meta: { requirement: ["WORKSPACE-UI-0011"] } },
  () => {
    const conflict = new SdkRequestError(409);
    const all = [organization("acme"), organization("old", undefined, { status: "ARCHIVED" })];

    expect(organizationFailure(conflict, "create", all, { key: " ACME " })).toBe("keyTaken");
    expect(organizationFailure(conflict, "create", all, { key: "new" })).toBe("place");
    expect(organizationFailure(conflict, "move", all, { id: "acme" })).toBe("place");
    expect(organizationFailure(conflict, "move", all, { id: "old" })).toBe("archived");
    expect(organizationFailure(conflict, "rename", all, { id: "acme" })).toBe("archived");
    expect(organizationFailure(conflict, "archive", all, { id: "acme" })).toBe("activeChild");
    expect(organizationFailure(conflict, "restore", all, { id: "old" })).toBe("archivedParent");

    const status = (code: number) => organizationFailure(new SdkRequestError(code), "rename", all, { id: "acme" });

    expect([400, 422, 403, 404, 500].map((code) => status(code))).toEqual([
      "rejected",
      "rejected",
      "forbidden",
      "missing",
      "unconfirmed",
    ]);

    expect(organizationFailure(new Error("Closed"), "rename", all, { id: "acme" })).toBe("unconfirmed");
  },
);
