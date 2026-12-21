import type { DataTableSearch } from "@taskmigo/ui/DataTable";

interface Entry {
  key?: string | undefined;
  name?: string;
  label?: string;
  dataType?: string;
  status: string;
}

function value(row: Entry, id: string) {
  switch (id) {
    case "name": {
      return row.name ?? row.label ?? "";
    }
    case "key": {
      return row.key ?? "";
    }
    case "status": {
      return row.status;
    }
    case "dataType": {
      return row.dataType ?? "";
    }
    default: {
      return "";
    }
  }
}

export function administrationRows<T extends Entry>(
  rows: T[],
  { columnFilters = [], sorting = [] }: DataTableSearch,
  locale: string,
) {
  const collator = new Intl.Collator(locale);

  return rows
    .filter((row) =>
      columnFilters.every((filter) => {
        const actual = value(row, filter.id);

        return filter.id === "name" || filter.id === "key"
          ? actual.toLocaleLowerCase(locale).includes(String(filter.value).toLocaleLowerCase(locale))
          : actual === filter.value;
      }),
    )
    .toSorted((left, right) => {
      for (const { id, desc } of sorting) {
        const difference = collator.compare(value(left, id), value(right, id));
        if (difference) {
          return desc ? -difference : difference;
        }
      }
      const a = left.key ?? "";
      const b = right.key ?? "";

      if (a === b) {
        return 0;
      }

      return a < b ? -1 : 1;
    });
}
