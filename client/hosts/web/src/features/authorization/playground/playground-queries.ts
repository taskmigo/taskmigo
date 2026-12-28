"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PlaygroundDraft, PlaygroundInput, RegisteredField, TicketType } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useLabel } from "#/features/ticketing/labels/use-label.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { attributeCatalog, type NamedTemplate } from "./attributes.ts";
import type { InputLookups } from "./input-document.ts";

const key = "statementPlayground";
/** Reference data is read once for a visit. Leaving the page drops it, so the next visit is authorized again. */
const reference = { gcTime: 0, staleTime: Number.POSITIVE_INFINITY, retry: false } as const;
const lookup = { gcTime: 60_000, staleTime: 60_000, retry: false } as const;
const noFields: RegisteredField[] = [];

type NamedType = TicketType & { key?: string | undefined };

/**
 * What Statements can govern, with the custom Fields of the given Organization. Only those who may test Statements can
 * read it, so a refusal also hides the page.
 */
export function usePlaygroundOperations(organizationId?: string) {
  const { statementPlayground } = useSDK();
  const client = useQueryClient();

  const read = {
    queryKey: [key, "operations", organizationId],
    ...reference,
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      unwrapSdkResult(await statementPlayground.operations(organizationId ? { organizationId } : {}, { signal })).data
        .operations,
  };

  /** `load` waits for the actions, for work that can start before they are shown. */
  return { query: useQuery(read), load: async () => client.query(read) };
}

const templateName = (type: NamedType, version: number) => `${type.key ?? type.id}@${version}`;

/**
 * Reads what suggestions and checks need. Whatever the viewer may not read is left out of the suggestions.
 *
 * @param organizationId whose Ticket Types and Fields an input uses
 * @param decidedIn the Organization that decides about the input, whose Roles and Groups a made-up User has; missing for
 *   the Instance
 */
export function usePlaygroundReferences(
  template: string | undefined,
  { organizationId, decidedIn }: { organizationId: string; decidedIn: string | undefined },
) {
  const t = useTranslations("statementPlayground");
  const label = useLabel();
  const client = useQueryClient();
  const sdk = useSDK();

  const fields = useQuery({
    queryKey: [key, "fields", organizationId],
    ...reference,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketFields.list({ organizationId }, { signal })).data,
  });

  const readTypes = {
    queryKey: [key, "types", organizationId],
    ...lookup,
    queryFn: async ({ signal }: { signal: AbortSignal }): Promise<NamedType[]> =>
      unwrapSdkResult(await sdk.ticketTypes.list({ organizationId }, { signal })).data,
  };

  const readVersions = (type: NamedType) => ({
    queryKey: [key, "versions", type.id],
    ...lookup,
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      unwrapSdkResult(await sdk.ticketTypes.listTemplates({ id: type.id, organizationId }, { signal })).data,
  });

  const chosen = useQuery({
    queryKey: [key, "template", organizationId, template],
    enabled: template !== undefined,
    ...lookup,
    queryFn: async ({ signal }): Promise<NamedTemplate | "missing"> => {
      const types = await client.query(readTypes);

      for (const type of types.filter((candidate) => template?.startsWith((candidate.key ?? candidate.id) + "@"))) {
        const versions = await client.query(readVersions(type));
        const version = versions.find((candidate) => templateName(type, candidate.version) === template);

        if (version && template) {
          const { fields: content } = unwrapSdkResult(
            await sdk.ticketTypes.getTemplate(
              { id: type.id, templateVersionId: version.id, organizationId },
              { signal },
            ),
          ).data;

          return { name: template, fields: content };
        }
      }

      return "missing";
    },
  });

  const version = template === undefined ? undefined : chosen.data;
  const registered = fields.data ?? noFields;

  const catalog = useMemo(
    () =>
      attributeCatalog({
        fields: registered,
        template: typeof version === "object" ? version : undefined,
        text: label,
        typeName: (type) => t(`types.${type}`),
        requiredName: t("required"),
      }),
    [registered, version, label, t],
  );

  const lookups = useMemo<InputLookups>(() => {
    const codes = (kind: "roles" | "groups") => (typed: string) =>
      client
        .query({
          queryKey: [key, kind, decidedIn, typed],
          ...lookup,
          queryFn: async ({ signal }) =>
            unwrapSdkResult(
              await sdk[kind].list(
                {
                  page: 1,
                  pageSize: 20,
                  ...(typed && { search: typed }),
                  ...(decidedIn && { accessScope: { organizationId: decidedIn } }),
                },
                { signal },
              ),
            ).data,
        })
        .then((found) => found.flatMap(({ code, displayName }) => (code ? [{ code, name: displayName ?? "" }] : [])));

    return {
      roles: codes("roles"),
      groups: codes("groups"),
      users: (typed) =>
        client
          .query({
            queryKey: [key, "users", typed],
            ...lookup,
            queryFn: async ({ signal }) =>
              unwrapSdkResult(
                await sdk.users.list(
                  { page: 1, pageSize: 20, ...(typed && { basic: { username: typed, status: "ACTIVE" } }) },
                  { signal },
                ),
              ).data,
          })
          .then((people) =>
            people.flatMap(({ id, username, displayName }) =>
              id && username ? [{ id, username, name: displayName ?? "" }] : [],
            ),
          ),
      ticketTypes: () => client.query(readTypes),
      templates: async () => {
        const types = await client.query(readTypes);
        const versions = await Promise.all(types.map((type) => client.query(readVersions(type))));

        return types.flatMap((type, index) =>
          (versions[index] ?? [])
            .toSorted((left, right) => right.version - left.version)
            .map(({ version: number, status }) => ({
              name: templateName(type, number),
              detail: [type.name, t(status === "ACTIVE" ? "templateActive" : "templateOld")].join(" · "),
            })),
        );
      },
    };
    // The query options only depend on the client, the SDK and the Organization.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [client, sdk, t, organizationId, decidedIn]);

  /** The name of one Template version, without listing the versions of every Ticket Type. */
  const nameTemplate = async (typeId: string, number: number | undefined) => {
    const types = await client.query(readTypes).catch(() => []);
    const type = types.find(({ id }) => id === typeId);

    return type && number !== undefined ? templateName(type, number) : undefined;
  };

  return { catalog, lookups, template: version, nameTemplate };
}

/** Names of the Users behind identifiers in an input, for display beside them. */
export function useUserNames(ids: readonly string[]) {
  const sdk = useSDK();
  const wanted = [...new Set(ids)].toSorted();

  return useQuery({
    queryKey: [key, "names", wanted],
    enabled: wanted.length > 0,
    ...lookup,
    queryFn: async ({ signal }) => {
      const people = await Promise.all(wanted.map((id) => sdk.users.get({ id }, { signal })));

      return new Map(
        people.flatMap((person, index) => {
          const id = wanted[index];

          return person.ok && id ? [[id, person.value.data.username ?? ""] as const] : [];
        }),
      );
    },
  }).data;
}

export function useRunPlayground() {
  const { statementPlayground } = useSDK();

  return useMutation({
    mutationFn: async (request: { draft?: PlaygroundDraft; inputs: PlaygroundInput[] }) =>
      unwrapSdkResult(await statementPlayground.run(request)).data,
  });
}

export function useCreateStatement() {
  const { statementPlayground } = useSDK();
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (request: { code: string; description?: string; statement: PlaygroundDraft }) =>
      unwrapSdkResult(await statementPlayground.createStatement(request)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ["statements"] }),
  });
}
