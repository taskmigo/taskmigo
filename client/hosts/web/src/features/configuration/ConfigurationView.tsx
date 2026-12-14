"use client";

import { Alert, AlertDescription, AlertTitle, Button } from "@taskmigo/ui";
import { z } from "zod";
import { useResource } from "#/internal/shared/resources/use-resource.ts";

const configuration = z.object({ retention: z.object({ user: z.string() }) });

export function ConfigurationView() {
  const resource = useResource("configuration");

  const data =
    resource.current && "value" in resource.current ? configuration.safeParse(resource.current.value.data) : undefined;

  return (
    <section className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Configuration</h1>
      {data?.success && (
        <div className="rounded-lg border p-5">
          <h2 className="font-medium">User retention</h2>
          <p className="mt-2 text-sm text-muted-foreground">{data.data.retention.user}</p>
        </div>
      )}
      {!data?.success && resource.current && (
        <Alert variant="destructive">
          <AlertTitle>Unable to load configuration</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={resource.retry}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!resource.current && <p role="status">Loading…</p>}
    </section>
  );
}
