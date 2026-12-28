"use client";

import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { AssignmentPicker, type Choice } from "#/features/identity/AssignmentPicker.tsx";

/** Who has access to a new Organization from the start. It needs at least one person. */
export function AdministratorsField({
  value,
  disabled,
  onChange,
}: {
  value: readonly Choice[];
  disabled: boolean;
  onChange: (value: Choice[]) => void;
}) {
  const t = useTranslations("organizations.form");
  const { open } = useDialogs();
  const id = useId();

  async function choose() {
    const people = await open(AssignmentPicker, {
      kind: "people",
      description: t("pickAdministrators"),
      selected: value,
    });

    if (people) {
      onChange(people);
    }
  }

  return (
    <div role="group" aria-labelledby={id} aria-describedby={id + "-help"} className="min-w-0 space-y-2">
      <span id={id} className="text-sm font-medium">
        {t("administrators")}
      </span>
      <div className="flex flex-wrap gap-2">
        {value.map((person) => (
          <Button
            key={person.id}
            type="button"
            variant="outline"
            className="h-auto min-h-9 max-w-full whitespace-normal"
            disabled={disabled}
            aria-label={t("removeAdministrator", { name: person.displayName })}
            onClick={() => onChange(value.filter((other) => other.id !== person.id))}
          >
            <span className="min-w-0 text-left wrap-anywhere">{person.displayName}</span>
            <X />
          </Button>
        ))}
        <Button type="button" variant="outline" disabled={disabled} onClick={() => void choose()}>
          <Plus />
          {t("chooseAdministrators")}
        </Button>
      </div>
      <p id={id + "-help"} className="text-sm text-muted-foreground">
        {t("administratorsHelp")}
      </p>
    </div>
  );
}
