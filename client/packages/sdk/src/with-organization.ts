import { shareLocalSessions, type SdkClient } from "#/create-sdk.ts";

type Invoke = (input: object, options?: object) => Promise<{ ok: boolean; status?: number }>;

/** The same service with the given selection in the input of every method. */
function selecting<S extends object>(service: S, selection: object, refused: number, onRefusal: () => void): S {
  return Object.freeze(
    Object.fromEntries(
      Object.entries(service as Record<string, Invoke>).map(([name, invoke]) => [
        name,
        async (input: object, options?: object) => {
          const result = await invoke({ ...input, ...selection }, options);
          if (!result.ok && result.status === refused) {
            onRefusal();
          }

          return result;
        },
      ]),
    ),
  ) as S;
}

/**
 * The same SDK for work in one Organization. Features keep calling it as if there were no other Organizations, so none
 * of them can forget the selection. Services that all Organizations share are left as they are.
 *
 * `onRefusal` is called when a change may have been refused because the Organization was archived meanwhile: that is a
 * conflict for work, and reads like missing permission for access rules.
 */
export function withOrganization(sdk: SdkClient, organizationId: string, onRefusal: () => void): SdkClient {
  const scoped = <S extends object>(service: S) => selecting(service, { organizationId }, 409, onRefusal);

  const ruled = <S extends object>(service: S) =>
    selecting(service, { accessScope: { organizationId } }, 403, onRefusal);

  const { schema, analyze } = scoped({ schema: sdk.language.schema, analyze: sdk.language.analyze });
  const language = Object.freeze({ ...sdk.language, schema, analyze });
  shareLocalSessions(sdk.language, language);

  return Object.freeze({
    ...sdk,
    language,
    tickets: scoped(sdk.tickets),
    ticketTypes: scoped(sdk.ticketTypes),
    ticketFields: scoped(sdk.ticketFields),
    ticketDiscussions: scoped(sdk.ticketDiscussions),
    groups: ruled(sdk.groups),
    roles: ruled(sdk.roles),
    statements: ruled(sdk.statements),
    grants: ruled(sdk.grants),
    organizationPeople: ruled(sdk.organizationPeople),
  });
}
