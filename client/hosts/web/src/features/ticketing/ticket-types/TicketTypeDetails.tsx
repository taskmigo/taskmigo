"use client";

import { defineUIResource } from "#/internal/shared/ui-access/define.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { isRefused, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { IdentityHeader } from "../IdentityHeader";
import { LifecycleBadge } from "../LifecycleBadge";
import { TicketTemplateHistory } from "./TicketTemplateHistory";
import { TicketTypeIdentityIcon } from "./TicketTypeBadge";
import { TicketTypeSettings } from "./TicketTypeSettings";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

const generalTab = defineUIResource({
  id: "ticket-types.detail.general",
  label: "General settings of a ticket type",
  context: "organization",
});

const templatesTab = defineUIResource({
  id: "ticket-types.detail.templates",
  label: "Templates of a ticket type",
  context: "organization",
});

export function TicketTypeDetails({
  id,
  renderTitle,
}: {
  id: string;
  renderTitle?: (state: { title?: string; loading: boolean }) => ReactNode;
}) {
  const t = useTranslations("ticketTypes.details");
  const names = useTranslations("ticketTypes.statusName");
  const errorText = useErrorText();
  const sdk = useSDK();
  const showGeneral = useShown(generalTab);
  const showTemplates = useShown(templatesTab);

  const resource = useQuery({
    queryKey: ["ticketTypes", id],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.get({ id }, { signal })),
  });

  const data = resource.data?.data;
  const title = renderTitle?.({ ...(data && { title: data.name }), loading: resource.isPending });

  if (resource.isPending) {
    return (
      <>
        {title}
        <p role="status">{t("loading")}</p>
      </>
    );
  }
  if (!data) {
    return (
      <>
        {title}
        <Alert variant="destructive">
          <AlertTitle>{errorText(resource.error, isRefused(resource.error) ? undefined : t("loadFailed"))}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void resource.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </>
    );
  }

  return (
    <section key={data.id} className="min-w-0 space-y-5">
      {title}
      <IdentityHeader
        icon={<TicketTypeIdentityIcon type={data} />}
        name={data.name}
        identifier={data.key}
        status={<LifecycleBadge status={data.status} label={names(data.status)} />}
      />
      {(showGeneral || showTemplates) && (
        <Tabs defaultValue={showGeneral ? "general" : "templates"}>
          <TabsList aria-label={t("settings")}>
            {showGeneral && <TabsTrigger value="general">{t("general")}</TabsTrigger>}
            {showTemplates && <TabsTrigger value="templates">{t("templates")}</TabsTrigger>}
          </TabsList>
          {/* Both tabs stay mounted so that switching between them keeps unsaved edits. */}
          {showGeneral && (
            <TabsContent value="general" keepMounted>
              <TicketTypeSettings initial={data} />
            </TabsContent>
          )}
          {showTemplates && (
            <TabsContent value="templates" keepMounted>
              <TicketTemplateHistory ticketTypeId={id} />
            </TabsContent>
          )}
        </Tabs>
      )}
    </section>
  );
}
