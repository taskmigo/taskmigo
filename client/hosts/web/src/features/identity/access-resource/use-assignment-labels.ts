"use client";

import { useTranslations } from "next-intl";
import type { AssignmentKind } from "../AssignmentPicker.tsx";
import type { AccessResourceKind } from "./access-resource.ts";

/** Names what a Group or Role can be assigned: its own kind reads as a child, such as "Child groups". */
export function useAssignmentLabels(kind: AccessResourceKind) {
  const t = useTranslations("accessResources");

  return (assignment: AssignmentKind) => {
    if (assignment === "groups") {
      return { name: t("groups.groups"), add: t("groups.addGroups"), pick: t("groups.pickGroups") };
    }
    if (assignment === "statements") {
      return { name: t("roles.statements"), add: t("addStatements"), pick: t("roles.pickStatements") };
    }

    return kind === "groups"
      ? { name: t("groups.roles"), add: t("addRoles"), pick: t("groups.pickRoles") }
      : { name: t("roles.roles"), add: t("roles.addRoles"), pick: t("roles.pickRoles") };
  };
}
