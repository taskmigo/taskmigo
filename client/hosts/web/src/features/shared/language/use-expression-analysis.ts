import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { LanguageContext } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useEffect, useRef, useState } from "react";
import { LocalLanguageClient } from "#/internal/runtime/language/local-language-client.ts";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { cachedLanguageSchema, denyLanguageSchema, languageSchemaKey, useLanguageSchema } from "./use-language-schema";

const schemaAccessDenied = new SdkRequestError(403);

async function waitForTyping(signal: AbortSignal) {
  signal.throwIfAborted();
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  const timer = globalThis.setTimeout(resolve, 220);
  const abort = () => reject(signal.reason);
  signal.addEventListener("abort", abort, { once: true });
  try {
    await promise;
  } finally {
    globalThis.clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

type LocalDiagnostics = Parameters<Parameters<typeof LocalLanguageClient.open>[1]>[0];
const emptyDiagnostics: NonNullable<LocalDiagnostics["entries"]> = [];

function useLocalLanguage(context: LanguageContext, enabled: boolean) {
  const { language } = useSDK();

  const [session, setSession] = useState<{
    context: LanguageContext;
    language: typeof language;
    client: LocalLanguageClient;
  }>();

  const pending = useRef<
    | { context: LanguageContext; language: typeof language; promise: Promise<LocalLanguageClient | undefined> }
    | undefined
  >(undefined);

  const [local, setLocal] = useState<{ client: LocalLanguageClient; report: LocalDiagnostics }>();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let closed = false;
    let connection: LocalLanguageClient | undefined;
    let remaining = 2;
    let ready = Promise.withResolvers<LocalLanguageClient | undefined>();

    pending.current = { context, language, promise: ready.promise };

    function recover() {
      const inactive = connection;
      connection = undefined;
      if (!closed) {
        setSession((current) => (current?.client === inactive ? undefined : current));
        setLocal((current) => (current?.client === inactive ? undefined : current));
        ready = Promise.withResolvers<LocalLanguageClient | undefined>();
        pending.current = { context, language, promise: ready.promise };
        void connect();
      }
    }

    async function connect() {
      if (remaining === 0) {
        // Resolve callers waiting for an editor that can still use remote analysis.
        // eslint-disable-next-line unicorn/no-useless-undefined
        ready.resolve(undefined);

        return;
      }
      remaining--;

      try {
        const client = await LocalLanguageClient.open(
          language,
          (report) => {
            if (connection && !closed) {
              setLocal({ client: connection, report });
            }
          },
          recover,
        );

        if (closed) {
          client.close();

          return;
        }

        connection = client;
        setSession({ context, language, client });
        ready.resolve(client);
      } catch {
        if (!closed) {
          void connect();
        }
      }
    }

    void connect();

    return () => {
      closed = true;
      pending.current = undefined;
      // eslint-disable-next-line unicorn/no-useless-undefined
      ready.resolve(undefined);
      void connection?.shutdown();
      setSession((current) => (current?.client === connection ? undefined : current));
      setLocal((current) => (current?.client === connection ? undefined : current));
    };
  }, [context, enabled, language]);

  const client = enabled && session?.context === context && session.language === language ? session.client : undefined;

  function waitForConnection() {
    const active = pending.current;

    return enabled && active?.context === context && active.language === language ? active.promise : undefined;
  }

  return { client, syntax: local?.client === client ? local?.report : undefined, waitForConnection };
}

/** The backend verdict follows the current draft and authorized schema, independent of caret motion. */
export function useExpressionAnalysis(context: LanguageContext, initialSource: string, enabled = true) {
  const { language } = useSDK();
  const [source, setSource] = useState(initialSource);
  const [caret, setCaret] = useState(initialSource.length);
  const queryClient = useQueryClient();
  const schemaKey = languageSchemaKey(context, language);
  const schema = useLanguageSchema(context, enabled);
  const { client, syntax, waitForConnection } = useLocalLanguage(context, enabled);
  const localDiagnostics = syntax?.source === source ? syntax.entries : undefined;
  const localInvalid = (localDiagnostics?.length ?? 0) > 0;
  const revision = enabled && schema.isSuccess ? schema.data?.revision : undefined;
  const requestedSource = enabled && !localInvalid && revision ? source : undefined;

  const analysis = useQuery({
    queryKey: ["languageAnalysis", schemaKey, revision, requestedSource],
    enabled: requestedSource !== undefined,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      if (requestedSource === undefined) {
        throw new Error("No active expression analysis");
      }
      if (requestedSource !== initialSource) {
        await waitForTyping(signal);
      }

      try {
        return unwrapSdkResult(await language.analyze({ context, source: requestedSource }, { signal })).data;
      } catch (error) {
        if (error instanceof SdkRequestError && error.status === 403) {
          await denyLanguageSchema(queryClient, schemaKey);
        }

        throw error;
      }
    },
  });

  const receivedRevision = analysis.data?.schemaRevision;
  const denied = analysis.error instanceof SdkRequestError && analysis.error.status === 403;
  const mismatch = revision !== undefined && receivedRevision !== undefined && receivedRevision !== revision;
  const { refetch: refreshSchema } = schema;

  useEffect(() => {
    if (mismatch) {
      void refreshSchema();
    }
  }, [mismatch, refreshSchema]);

  const metadata = enabled && schema.isSuccess && !denied && !mismatch ? (schema.data ?? undefined) : undefined;

  useEffect(() => {
    client?.update(source, metadata);
  }, [client, metadata, source]);

  async function complete(value: string, cursor: number, signal: AbortSignal) {
    if (
      value !== source ||
      !enabled ||
      denied ||
      mismatch ||
      schema.isError ||
      queryClient.getQueryData(schemaKey) === null ||
      signal.aborted
    ) {
      return [];
    }

    const [active, effective] = await Promise.all([
      client ?? waitForConnection(),
      metadata ??
        refreshSchema({ cancelRefetch: false }).then((result) => (result.isSuccess ? result.data : undefined)),
    ]);

    if (!active || !effective || signal.aborted) {
      return [];
    }

    // A new authorization can have the same revision; bind candidates to the actual cache entry.
    const isCurrent = () => cachedLanguageSchema(queryClient, schemaKey) === effective;
    if (!isCurrent()) {
      return [];
    }

    active.update(value, effective);
    const completions = await active.complete(value, cursor, signal);

    return !signal.aborted && isCurrent() ? completions.map((candidate) => ({ ...candidate, isCurrent })) : [];
  }

  const current =
    requestedSource === source &&
    analysis.isSuccess &&
    !analysis.isFetching &&
    !schema.isFetching &&
    receivedRevision === revision
      ? analysis.data
      : undefined;

  function changeSource(value: string, cursor: number) {
    setSource(value);
    setCaret(cursor);
  }

  function retry() {
    if (schema.isError || schema.data === null || mismatch || denied) {
      void refreshSchema().then((next) => {
        if (next.isSuccess && next.data?.revision === revision && requestedSource !== undefined) {
          void analysis.refetch();
        }
      });

      return;
    }
    void analysis.refetch();
  }

  return {
    source,
    caret,
    changeSource,
    current,
    complete,
    completionScope: metadata,
    localDiagnostics: localDiagnostics ?? emptyDiagnostics,
    fields: metadata?.fields ?? [],
    checking: analysis.isFetching || (enabled && schema.isFetching),
    error: schema.error ?? (schema.data === null ? schemaAccessDenied : analysis.error),
    retry,
  };
}
