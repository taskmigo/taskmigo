"use client";

import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { useTranslations } from "next-intl";
import { createContext, useContext, type ReactNode } from "react";
import type { z } from "zod";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import type { RecordDefinition } from "./definition.ts";
import { recordOperation } from "./operations.ts";

export type AppRecord = Readonly<Record<string, unknown>>;

/** Names the page in the header. A page about one record passes the name of the record once it is known. */
export type RenderTitle = (state?: { title?: string | undefined; loading: boolean }) => ReactNode;

const RecordContext = createContext<AppRecord>({});

/** Shown in place of a block that cannot be drawn. */
export function BlockFailure() {
  const t = useTranslations("errors");

  return (
    <Alert variant="destructive">
      <AlertTitle>{t("pageBlock")}</AlertTitle>
    </Alert>
  );
}

/** Gives the record of the page to a component, once it has the shape that the component needs. */
export function WithRecord<S extends z.ZodType>({
  schema,
  children,
}: {
  schema: S;
  children: (record: z.output<S>) => ReactNode;
}) {
  const record = schema.safeParse(useContext(RecordContext));
  if (!record.success) {
    console.error("The record of this page does not fit the component", record.error);

    return <BlockFailure />;
  }

  return children(record.data);
}

/** Reads the record that a page is about, and shows the page once it is there. */
export function RecordPage({
  record: { source, title, loading, failed, unavailable },
  text,
  renderTitle,
  children,
}: {
  record: RecordDefinition;
  text: (value: string) => string;
  renderTitle: RenderTitle;
  children: ReactNode;
}) {
  const t = useTranslations("connection");
  const sdk = useSDK();
  const { operation, input = {} } = source;

  // Never reuse a cached record: access can change between visits.
  const resource = useQuery({
    queryKey: ["apps", operation, input],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => recordOperation(operation)(sdk, input, signal),
  });

  if (resource.isPending) {
    return (
      <>
        {renderTitle({ loading: true })}
        <div role="status" aria-label={text(loading)} className="space-y-4">
          <Skeleton aria-hidden="true" className="h-10 w-64" />
          <Skeleton aria-hidden="true" className="h-24 w-full" />
        </div>
      </>
    );
  }

  if (resource.isError) {
    // A refusal and a missing record read the same, so the page never confirms that a record exists.
    const hidden =
      resource.error instanceof SdkRequestError && (resource.error.status === 403 || resource.error.status === 404);

    return (
      <>
        {renderTitle({ loading: false })}
        <Alert variant={hidden ? "default" : "destructive"}>
          <AlertTitle>{text(hidden ? unavailable.title : failed)}</AlertTitle>
          <AlertDescription>
            {hidden ? (
              text(unavailable.description)
            ) : (
              <Button variant="outline" onClick={() => void resource.refetch()}>
                {t("retry")}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      </>
    );
  }

  const name = resource.data[title];

  return (
    <RecordContext value={resource.data}>
      {renderTitle({ title: typeof name === "string" ? name : undefined, loading: false })}
      {children}
    </RecordContext>
  );
}
