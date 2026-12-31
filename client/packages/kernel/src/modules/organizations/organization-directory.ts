import {
  directoryPersonListEnvelope,
  directoryProjectListEnvelope,
  directorySourceListEnvelope,
  type HandlerInput,
  type organizationDirectoryContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { inAccessScope, pageQuery } from "#/modules/page-query.ts";

type DirectoryContract = typeof organizationDirectoryContract;
type Input<M extends keyof DirectoryContract> = HandlerInput<DirectoryContract[M]>;

/** The query of one view, without the parts that narrow nothing. */
function query(input: { includeDescendants: boolean }, more: Record<string, string | undefined> = {}) {
  const given = Object.entries(more).filter((entry): entry is [string, string] => Boolean(entry[1]));

  return new URLSearchParams([["includeDescendants", String(input.includeDescendants)], ...given]).toString();
}

/** The people and Projects of an Organization and of those below it. */
export class OrganizationDirectory implements ContractHandler<DirectoryContract> {
  sources({ accessScope, ...input }: Input<"sources">, { signal }: HandlerContext) {
    const path = inAccessScope(`/organization-directory/sources?${query(input)}`, accessScope);

    return http.get(path, { signal, schema: directorySourceListEnvelope });
  }

  people(
    { accessScope, page, pageSize, search, sourceOrganizationId, relationship, ...input }: Input<"people">,
    { signal }: HandlerContext,
  ) {
    const parameters = query(input, { search, sourceOrganizationId, relationship });
    const path: `/${string}` = `/organization-directory/people?${pageQuery({ page, pageSize })}&${parameters}`;

    return http.get(inAccessScope(path, accessScope), { signal, schema: directoryPersonListEnvelope });
  }

  projects(
    { accessScope, page, pageSize, search, sourceOrganizationId, ...input }: Input<"projects">,
    { signal }: HandlerContext,
  ) {
    const parameters = query(input, { search, sourceOrganizationId });
    const path: `/${string}` = `/organization-directory/projects?${pageQuery({ page, pageSize })}&${parameters}`;

    return http.get(inAccessScope(path, accessScope), { signal, schema: directoryProjectListEnvelope });
  }
}
