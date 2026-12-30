"use client";

import type { Organization } from "@taskmigo/protocol";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { HistoryDialog } from "#/features/shared/history/HistoryDialog.tsx";
import { knownMessage } from "#/internal/shared/known-message.ts";
import { useOrganizationHistory } from "./organization-queries.ts";
import { useOrganizationTree } from "./use-organization-tree.ts";

/** Who changed the name, the parent or the status of one Organization, newest first. */
export function OrganizationHistory({ organization, dialog }: { organization: Organization; dialog: DialogControl }) {
  const t = useTranslations("organizations.history");
  const texts = useTranslations("organizations");
  const fields = useTranslations("organizations.history.fields");
  const statuses = useTranslations("organizations.status");
  const tree = useOrganizationTree();
  const [page, setPage] = useState(1);
  const history = useOrganizationHistory(organization.id, page);

  const show = (field: string, value: string) => {
    if (field === "parentId") {
      // The history keeps the identity, so a parent reads as it is called now.
      return tree.find((node) => node.organization.id === value)?.organization.name ?? value;
    }

    return field === "status" ? knownMessage(statuses, value) : value;
  };

  return (
    <HistoryDialog
      labels={{
        title: t("title", { name: organization.name }),
        description: t("description"),
        loading: t("loading"),
        failed: t("failed"),
        empty: t("empty"),
        pagination: t("pagination"),
        none: t("none"),
        changedTo: t("changedTo"),
        retry: texts("retry"),
        close: texts("close"),
      }}
      history={history}
      page={page}
      onPage={setPage}
      fieldName={(field) => knownMessage(fields, field)}
      showValue={show}
      dialog={dialog}
    />
  );
}
