"use client";

import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { useLocale, useTranslations } from "next-intl";
import { createContext, useContext, type ReactNode } from "react";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import type { DataSource, RecordDefinition } from "./definition.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { readRecord, type AppRecord } from "./operations.ts";
import { displayText } from "./display-text.ts";
import { readPath } from "./references.ts";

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

// Never reuse a cached record: access can change between visits.
function useRecord({ operation, input = {} }: DataSource) {
  const sdk = useSDK();

  return useQuery({
    queryKey: ["apps", operation, input],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => readRecord(sdk, operation, input, signal),
  });
}

/** Gives the record that the page is about to a component. */
export function WithRecord({ children }: { children: (record: AppRecord) => ReactNode }) {
  return children(useContext(RecordContext));
}

/** Reads a record for one block of a page. The rest of the page does not wait for it. */
export function LoadRecord({ source, children }: { source: DataSource; children: (record: AppRecord) => ReactNode }) {
  const t = useTranslations("components");
  const errorText = useErrorText();
  const { data, error, isPending, refetch } = useRecord(source);

  if (isPending) {
    return <Skeleton role="status" aria-label={t("loading")} className="h-24 w-full" />;
  }

  return data ? (
    children(data)
  ) : (
    <Alert variant="destructive">
      <AlertTitle>{errorText(error)}</AlertTitle>
      <AlertDescription>
        <Button variant="outline" onClick={() => void refetch()}>
          {t("retry")}
        </Button>
      </AlertDescription>
    </Alert>
  );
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
  const locale = useLocale();
  const resource = useRecord(source);

  if (resource.isPending) {
    return (
      <>
        {renderTitle({ loading: true })}
        <div role="status" className="space-y-4">
          <span className="sr-only">{text(loading)}</span>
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

  const name = displayText(readPath(resource.data, title), locale);

  return (
    <RecordContext value={resource.data}>
      {renderTitle({ title: name, loading: false })}
      {children}
    </RecordContext>
  );
}
