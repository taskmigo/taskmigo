"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { AccessList, type AccessSide } from "./AccessList.tsx";
import { AssignmentPicker, type AssignmentKind, type Choice } from "./AssignmentPicker.tsx";

export type Access = Readonly<Record<AssignmentKind, readonly Choice[]>>;

/** Chooses the Groups and Roles of someone who has none yet. */
export function AccessField({ value, onChange }: { value: Access; onChange: (next: Access) => void }) {
  const t = useTranslations("people.create");
  const [picking, setPicking] = useState<AssignmentKind>();

  const side = (kind: AssignmentKind): AccessSide => ({
    assigned: value[kind],
    inherited: [],
    edit: {
      original: [],
      addLabel: t(kind === "groups" ? "addGroups" : "addRoles"),
      onChange: (next) => onChange({ ...value, [kind]: next }),
      onAdd: () => setPicking(kind),
    },
  });

  return (
    <>
      <AccessList groups={side("groups")} roles={side("roles")} />
      <AssignmentPicker
        kind={picking ?? "groups"}
        selected={value[picking ?? "groups"]}
        open={picking !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setPicking(undefined);
          }
        }}
        onDone={(next) => {
          if (picking) {
            onChange({ ...value, [picking]: next });
          }
          setPicking(undefined);
        }}
      />
    </>
  );
}
