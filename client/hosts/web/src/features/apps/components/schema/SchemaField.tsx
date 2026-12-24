"use client";

import { useEffect } from "react";
import type { DataSource } from "../../definition.ts";
import { schemaValid, type SchemaDraft } from "./schema-draft.ts";
import { SchemaEditor } from "./SchemaEditor.tsx";
import { useRegistry } from "./use-registry.ts";

/** Designs a new schema inside a form. */
export function SchemaField({
  source,
  value,
  disabled,
  onChange,
}: {
  source: DataSource;
  value: SchemaDraft;
  disabled: boolean;
  onChange: (value: SchemaDraft) => void;
}) {
  const registry = useRegistry(source);
  const registered = registry.data;

  const check = (fields: SchemaDraft["fields"]) =>
    fields.length === 0 || (registered !== undefined && schemaValid(fields, registered));

  const valid = check(value.fields);

  // The registered fields can change after the user chose them.
  useEffect(() => {
    if (valid !== value.valid) {
      onChange({ ...value, valid });
    }
  }, [valid, value, onChange]);

  return (
    <SchemaEditor
      fields={value.fields}
      registry={registry}
      disabled={disabled}
      onChange={(fields) => onChange({ fields, valid: check(fields) })}
    />
  );
}
