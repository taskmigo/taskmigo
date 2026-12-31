"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Switch } from "@taskmigo/ui/Switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useAccessPlace } from "#/features/identity/access-resource/access-place.ts";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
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
  const errorText = useErrorText();
  const switchId = useId();
  // A view that was opened stays, so that its search and choices are still there on return.
  const [opened, setOpened] = useState<readonly unknown[]>(["people"]);
  const [includeDescendants, setIncludeDescendants] = useState(false);

  const sources = useQuery({
    queryKey: ["organization-directory", "sources", organizationId, includeDescendants],
    gcTime: 0,
    // The choices stay while the switch changes them. Another Organization mounts this anew.
    placeholderData: keepPreviousData,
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
      {sources.isError && (
        <Alert variant="destructive">
          <AlertTitle>{errorText(sources.error) ?? t("sourcesFailed")}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void sources.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <Tabs
        defaultValue="people"
        className="space-y-4"
        onValueChange={(tab) => setOpened((before) => (before.includes(tab) ? before : [...before, tab]))}
      >
        <TabsList>
          <TabsTrigger value="people">{t("people")}</TabsTrigger>
          <TabsTrigger value="projects">{t("projects")}</TabsTrigger>
        </TabsList>
        <TabsContent value="people" keepMounted={opened.includes("people")}>
          <DirectoryPeople {...view} />
        </TabsContent>
        <TabsContent value="projects" keepMounted={opened.includes("projects")}>
          <DirectoryProjects {...view} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
