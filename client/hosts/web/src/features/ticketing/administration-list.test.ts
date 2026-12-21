import { expect, it } from "vitest";
import { administrationRows } from "./administration-list";

const fields = [
  { key: "z", label: "Ngày", dataType: "DATE", status: "ACTIVE" },
  { key: "b", label: "Ngày", dataType: "DATETIME", status: "ARCHIVED" },
  { key: "a", label: "Ngày", dataType: "DATE", status: "ACTIVE" },
];

it("orders by key without changing the authorized response", () => {
  expect(administrationRows(fields, {}, "vi").map((row) => row.key)).toEqual(["a", "b", "z"]);
  expect(fields[0]?.key).toBe("z");
});

it("combines localized text with exact data type and lifecycle and breaks ties by key", () => {
  expect(
    administrationRows(
      fields,
      {
        columnFilters: [
          { id: "name", value: "NGÀY" },
          { id: "dataType", value: "DATE" },
          { id: "status", value: "ACTIVE" },
        ],
        sorting: [{ id: "name", desc: true }],
      },
      "vi",
    ).map((row) => row.key),
  ).toEqual(["a", "z"]);

  expect(administrationRows(fields, { columnFilters: [{ id: "dataType", value: "DATE" }] }, "vi")).toHaveLength(2);
});

it("searches Type names and keys independently of visibility and retains retired matches", () => {
  const rows = [
    { name: "Bug", key: "Issue", status: "RETIRED" },
    { name: "Bug report", status: "ACTIVE" },
  ];

  expect(
    administrationRows(
      rows,
      {
        columnFilters: [
          { id: "key", value: "ISS" },
          { id: "name", value: "bug" },
        ],
      },
      "en",
    ),
  ).toEqual([rows[0]]);

  expect(administrationRows(rows, { sorting: [{ id: "status", desc: false }] }, "en")).toEqual([rows[1], rows[0]]);
  expect(administrationRows(rows, { columnFilters: [{ id: "status", value: "RET" }] }, "en")).toEqual([]);
});
