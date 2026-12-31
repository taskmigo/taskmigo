"use client";

import type { ProjectMember, ProjectRepresentation } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { canEnd, dayInUtc, todayInUtc } from "../organization-access/affiliation-model.ts";
import { PersonSection } from "../PersonSection.tsx";
import { useProjectPlace } from "./project-place.ts";
import { RepresentationDialog } from "./RepresentationDialog.tsx";

const removeFailures = new Map([
  [403, "refused"],
  [404, "unavailable"],
  [409, "started"],
] as const);

/** On whose behalf a member works in the Project, the newest first. */
export function RepresentationCard({ member, editable }: { member: ProjectMember; editable: boolean }) {
  const t = useTranslations("representations");
  const affiliations = useTranslations("affiliations");
  const format = useFormatter();
  const errorText = useErrorText();
  const sdk = useSDK();
  const client = useQueryClient();
  const { open, confirm } = useDialogs();
  const { organizationId, projectId } = useProjectPlace();
  const today = todayInUtc();
  const formatDay = (date: string) => format.dateTime(dayInUtc(date), { dateStyle: "medium", timeZone: "UTC" });
  const organizations = new Map(member.organizations.map((organization) => [organization.id, organization]));
  const offered = member.organizations.some((organization) => organization.participating && !organization.archived);
  const isMember = member.memberships.length > 0;

  const show = (action: "add" | "edit" | "end", record?: ProjectRepresentation) =>
    void open(RepresentationDialog, { action, member, ...(record && { record }) });

  const remove = (record: ProjectRepresentation) =>
    void confirm({
      title: t("removeTitle"),
      description: affiliations("removeDescription", { date: formatDay(record.startDate) }),
      confirmLabel: affiliations("remove"),
      cancelLabel: affiliations("cancel"),
      pendingLabel: affiliations("removing"),
      failure: (error) => {
        const status = error instanceof SdkRequestError ? error.status : undefined;
        const refused = status !== undefined && status < 500;
        const known = removeFailures.get(status as 403) ?? "unconfirmed";

        return {
          title: refused ? t("removeFailed") : affiliations("unconfirmedTitle"),
          description: errorText(error, t(`removeFailure.${known}`)) ?? "",
        };
      },
      onConfirm: async () => {
        try {
          unwrapSdkResult(
            await sdk.projectMembers.removeRepresentation({
              userId: member.userId,
              recordId: record.id,
              accessScope: { organizationId, projectId },
            }),
          );
        } finally {
          await client.invalidateQueries({ queryKey: ["project-members"] });
        }
      },
    });

  return (
    <PersonSection id="person-representation" title={t("title")}>
      <div className="space-y-4">
        {member.representations.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y">
            {member.representations.map((record) => {
              const organization = organizations.get(record.organizationId);
              const name = organization?.name ?? "";

              const period = record.endDate
                ? affiliations("period", { start: formatDay(record.startDate), end: formatDay(record.endDate) })
                : affiliations("since", { start: formatDay(record.startDate) });

              // Each button says which record it changes, as a person has several.
              const named = { record: `${name}, ${period}` };

              return (
                <li key={record.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-48 flex-1">
                    <p className="font-medium wrap-anywhere">{name}</p>
                    <p className="text-sm text-muted-foreground">{period}</p>
                  </div>
                  <Badge variant={record.state === "CURRENT" ? "default" : "secondary"}>
                    {affiliations(`states.${record.state}`)}
                  </Badge>
                  {editable && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => show("edit", record)}
                        aria-label={affiliations("editNamed", named)}
                      >
                        {affiliations("edit")}
                      </Button>
                      {canEnd(record, today) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => show("end", record)}
                          aria-label={affiliations("endNamed", named)}
                        >
                          {affiliations("end")}
                        </Button>
                      )}
                      {record.state === "UPCOMING" && (
                        <Button
                          type="button"
                          variant="destructive-outline"
                          size="sm"
                          onClick={() => remove(record)}
                          aria-label={affiliations("removeNamed", named)}
                        >
                          {affiliations("remove")}
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {editable && !isMember && <p className="text-sm text-muted-foreground">{t("membershipFirst")}</p>}
        {editable && isMember && offered && (
          <Button type="button" variant="outline" onClick={() => show("add")}>
            <Plus />
            {t("add")}
          </Button>
        )}
      </div>
    </PersonSection>
  );
}
