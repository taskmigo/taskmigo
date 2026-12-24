"use client";

import { useState } from "react";
import type { IconName } from "../icons.ts";
import type { Template } from "../text.ts";
import { RelationList, type Choice, type InheritedChoice, type Relation } from "./RelationList.tsx";
import { ResourcePicker, type PickerContent } from "./ResourcePicker.tsx";

export interface EditableRelation {
  name: string;
  label: string;
  icon: IconName;
  addLabel: string;
  picker: PickerContent;
  /** What the record has when editing begins. */
  original: readonly Choice[];
  inherited: readonly InheritedChoice[];
}

type Value = Readonly<Record<string, readonly Choice[]>>;

/** Chooses connected records of several kinds. */
export function RelationsField({
  label,
  searchLabel,
  sourceLabels,
  relations,
  value,
  onChange,
}: {
  label: string;
  searchLabel: string;
  sourceLabels: Readonly<Record<string, Template>>;
  relations: readonly EditableRelation[];
  value: Value;
  onChange: (next: Value) => void;
}) {
  const [picking, setPicking] = useState<string>();
  const active = relations.find(({ name }) => name === picking) ?? relations[0];

  const lists = relations.map(({ name, label: kind, icon, addLabel, original, inherited }): Relation => ({
    name,
    label: kind,
    icon,
    assigned: value[name] ?? [],
    inherited,
    edit: {
      original,
      addLabel,
      onChange: (next) => onChange({ ...value, [name]: next }),
      onAdd: () => setPicking(name),
    },
  }));

  return (
    <>
      <RelationList
        label={label}
        searchLabel={searchLabel}
        sourceLabels={sourceLabels}
        relations={lists}
        // What stays assigned decides which inherited entries survive saving.
        retained={
          new Set(
            Object.values(value)
              .flat()
              .map(({ id }) => id),
          )
        }
      />
      {active && (
        <ResourcePicker
          content={active.picker}
          selected={value[active.name] ?? []}
          open={picking !== undefined}
          onOpenChange={(open) => {
            if (!open) {
              setPicking(undefined);
            }
          }}
          onDone={(next) => {
            onChange({ ...value, [active.name]: next });
            setPicking(undefined);
          }}
        />
      )}
    </>
  );
}
