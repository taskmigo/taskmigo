"use client";

import type { PlaygroundOperation, UIResourceItem } from "@taskmigo/protocol";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { AssignmentPicker, type Choice } from "#/features/identity/AssignmentPicker.tsx";
import type { AttributeCatalog } from "./attributes.ts";
import { PlaygroundSection } from "./PlaygroundSection.tsx";
import { Choose, StatementFields, type StatementText } from "./StatementFields.tsx";

export interface DraftModel extends StatementText {
  /** Where it applies: the identity of an Organization or one of the other choices. */
  place: string;
  roles: readonly Choice[];
}

/** The Statement being written, and the Roles that would receive it. */
export const DraftSection = memo(function DraftSection({
  draft,
  error,
  places,
  testedIn,
  operations,
  parts,
  catalog,
  onChange,
}: {
  draft: DraftModel;
  /** Why the server refuses the draft as it is now. */
  error: string | undefined;
  places: { value: string; label: string }[];
  /** The Organization in which requests about its work and access are tested. */
  testedIn: string | undefined;
  operations: readonly PlaygroundOperation[];
  parts: readonly UIResourceItem[];
  catalog: AttributeCatalog;
  onChange: (patch: Partial<DraftModel>) => void;
}) {
  const t = useTranslations("statementPlayground");
  const { open } = useDialogs();

  async function addRoles() {
    const roles = await open(AssignmentPicker, {
      kind: "roles",
      description: t("pickRoles"),
      selected: draft.roles,
    });

    if (roles) {
      onChange({ roles });
    }
  }

  return (
    <PlaygroundSection
      title={t("draftName")}
      actions={
        <>
          <span className="text-sm">{t("assignTo")}</span>
          {draft.roles.length === 0 && <span className="text-sm text-muted-foreground">{t("everyone")}</span>}
          {draft.roles.map((role) => (
            <Button
              key={role.id}
              type="button"
              variant="outline"
              aria-label={t("removeRole", { name: role.displayName })}
              onClick={() => onChange({ roles: draft.roles.filter(({ id }) => id !== role.id) })}
            >
              {role.displayName}
              <X />
            </Button>
          ))}
          <Button type="button" variant="outline" onClick={() => void addRoles()}>
            <Plus /> {t("addRole")}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Choose
            label={t("appliesTo.label")}
            value={draft.place}
            items={places}
            onChange={(place) => onChange({ place })}
          />
          {testedIn && <p className="text-sm text-muted-foreground">{t("testedIn", { name: testedIn })}</p>}
        </div>
        <StatementFields
          draft={draft}
          error={error}
          operations={operations}
          parts={parts}
          catalog={catalog}
          onChange={onChange}
        />
      </div>
    </PlaygroundSection>
  );
});
