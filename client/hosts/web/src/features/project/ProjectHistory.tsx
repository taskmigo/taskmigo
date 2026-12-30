"use client";

import type { Project } from "@taskmigo/protocol";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { HistoryDialog } from "#/features/shared/history/HistoryDialog.tsx";
import { knownMessage } from "#/internal/shared/known-message.ts";
import { useProjectHistory } from "./project-queries.ts";

/** Who changed the name or the status of one Project, newest first. */
export function ProjectHistory({ project, dialog }: { project: Project; dialog: DialogControl }) {
  const t = useTranslations("projects.history");
  const texts = useTranslations("projects");
  const fields = useTranslations("projects.history.fields");
  const statuses = useTranslations("projects.status");
  const [page, setPage] = useState(1);
  const history = useProjectHistory(project.organizationId, project.id, page);

  return (
    <HistoryDialog
      labels={{
        title: t("title", { name: project.name }),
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
      history={
        history.data
          ? {
              ...history,
              data: {
                ...history.data,
                // A Project never leaves its Organization, so only the identity of it would be read here.
                data: history.data.data.map((event) => ({
                  ...event,
                  changes: event.changes.filter(({ field }) => field !== "organizationId"),
                })),
              },
            }
          : history
      }
      page={page}
      onPage={setPage}
      fieldName={(field) => knownMessage(fields, field)}
      showValue={(field, value) => (field === "status" ? knownMessage(statuses, value) : value)}
      dialog={dialog}
    />
  );
}
