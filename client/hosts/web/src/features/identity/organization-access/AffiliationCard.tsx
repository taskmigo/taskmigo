"use client";

import type { AffiliationRecord } from "@taskmigo/protocol";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { PersonSection } from "../PersonSection.tsx";
import { accessNotice, canEnd, type Days, dayInUtc, todayInUtc } from "./affiliation-model.ts";
import { AffiliationDialog, type AffiliationKind } from "./AffiliationDialog.tsx";
import type { AffiliationStore } from "./affiliation-store.ts";

const removeFailures = new Map([
  [403, "refused"],
  [404, "unavailable"],
  [409, "started"],
] as const);

/** The memberships or the engagements of one person, the newest first. */
export function AffiliationCard({
  kind,
  store,
  editable,
  records,
  hasAccess,
  representations = [],
}: {
  kind: AffiliationKind;
  store: AffiliationStore;
  /** The viewer may change these records, and nothing around them is read-only. */
  editable: boolean;
  records: readonly AffiliationRecord[];
  /** The person has Groups or Roles here. Undefined when that cannot be read. */
  hasAccess: boolean | undefined;
  /** The representations of a member of a Project, which follow the days of their membership. */
  representations?: readonly (Days & { membershipId: string })[];
}) {
  const t = useTranslations("affiliations");
  const format = useFormatter();
  const errorText = useErrorText();
  const client = useQueryClient();
  const { open, confirm } = useDialogs();
  const today = todayInUtc();
  const formatDay = (date: string) => format.dateTime(dayInUtc(date), { dateStyle: "medium", timeZone: "UTC" });
  const notice = kind === "membership" && hasAccess ? accessNotice(records) : undefined;

  const show = (action: "add" | "edit" | "end", record?: AffiliationRecord) =>
    void open(AffiliationDialog, {
      action,
      kind,
      store,
      ...(record && { record }),
      keepsAccess: kind === "membership" ? hasAccess : false,
      representations,
    });

  const remove = (record: AffiliationRecord) =>
    void confirm({
      title: t(`${kind}.removeTitle`),
      description: [
        t("removeDescription", { date: formatDay(record.startDate) }),
        ...(representations.some((one) => one.membershipId === record.id) ? [t("removesRepresentation")] : []),
      ].join(" "),
      confirmLabel: t("remove"),
      cancelLabel: t("cancel"),
      pendingLabel: t("removing"),
      failure: (error) => {
        const status = error instanceof SdkRequestError ? error.status : undefined;
        const refused = status !== undefined && status < 500;

        const known = removeFailures.get(status as 403) ?? "unconfirmed";
        let reason = t(`removeFailure.${known}`);

        // In a Project the server gives the same answers for an archived one.
        if (store.place === "project" && status === 403) {
          reason = t("projectRefused");
        } else if (store.place === "project" && known === "started") {
          reason = t("removeFailure.startedInProject");
        }

        return {
          title: t(refused ? "removeFailed" : "unconfirmedTitle"),
          description: errorText(error, reason) ?? "",
        };
      },
      onConfirm: async () => {
        try {
          await store.remove(record);
        } finally {
          await client.invalidateQueries({ queryKey: store.queryKey });
        }
      },
    });

  return (
    <PersonSection id={`person-${kind}`} title={t(`${kind}.title`)}>
      <div className="space-y-4">
        {notice && (
          <Alert>
            <AlertTitle>{t(notice)}</AlertTitle>
          </Alert>
        )}
        {records.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t(`${kind}.empty`)}</p>
        ) : (
          <ul className="divide-y">
            {records.map((record) => {
              const type = record.engagementType ? t(`types.${record.engagementType}`) : t("member");

              const period = record.endDate
                ? t("period", { start: formatDay(record.startDate), end: formatDay(record.endDate) })
                : t("since", { start: formatDay(record.startDate) });

              // Each button says which record it changes, as a person has several.
              const named = { record: `${type}, ${period}` };

              return (
                <li key={record.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-48 flex-1">
                    <p className="font-medium">{type}</p>
                    <p className="text-sm text-muted-foreground">{period}</p>
                  </div>
                  <Badge variant={record.state === "CURRENT" ? "default" : "secondary"}>
                    {t(`states.${record.state}`)}
                  </Badge>
                  {editable && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => show("edit", record)}
                        aria-label={t("editNamed", named)}
                      >
                        {t("edit")}
                      </Button>
                      {canEnd(record, today) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => show("end", record)}
                          aria-label={t("endNamed", named)}
                        >
                          {t("end")}
                        </Button>
                      )}
                      {record.state === "UPCOMING" && (
                        <Button
                          type="button"
                          variant="destructive-outline"
                          size="sm"
                          onClick={() => remove(record)}
                          aria-label={t("removeNamed", named)}
                        >
                          {t("remove")}
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {editable && (
          <Button type="button" variant="outline" onClick={() => show("add")}>
            <Plus />
            {t(`${kind}.add`)}
          </Button>
        )}
      </div>
    </PersonSection>
  );
}
