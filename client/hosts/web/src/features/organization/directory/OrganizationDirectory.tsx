"use client";

import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Switch } from "@taskmigo/ui/Switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useAccessPlace } from "#/features/identity/access-resource/access-place.ts";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { DirectoryPeople } from "./DirectoryPeople.tsx";
import { DirectoryProjects } from "./DirectoryProjects.tsx";

/** The people and Projects of the Organization, and when asked of the Organizations below it. It changes nothing. */
export function OrganizationDirectory() {
  const { organizationId = "" } = useAccessPlace();

  // Nothing of one Organization stays on screen for another one.
  return <Directory key={organizationId} organizationId={organizationId} />;
}

function Directory({ organizationId }: { organizationId: string }) {
  const t = useTranslations("directory");
  const sdk = useSDK();
  const switchId = useId();
  const [includeDescendants, setIncludeDescendants] = useState(false);

  const sources = useQuery({
    queryKey: ["organization-directory", "sources", organizationId, includeDescendants],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.organizationDirectory.sources({ includeDescendants, accessScope: { organizationId } }, { signal }),
      ).data,
  });

  const view = { organizationId, includeDescendants, sources: sources.data ?? [] };

  return (
    <section className="space-y-4">
      <ListHeading title={t("title")} description={t("subtitle")} />
      <label htmlFor={switchId} className="flex min-h-11 items-center gap-2 text-sm">
        <Switch id={switchId} checked={includeDescendants} onCheckedChange={setIncludeDescendants} />
        {t("includeBelow")}
      </label>
      <Tabs defaultValue="people" className="space-y-4">
        <TabsList>
          <TabsTrigger value="people">{t("people")}</TabsTrigger>
          <TabsTrigger value="projects">{t("projects")}</TabsTrigger>
        </TabsList>
        <TabsContent value="people">
          <DirectoryPeople {...view} />
        </TabsContent>
        <TabsContent value="projects">
          <DirectoryProjects {...view} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
