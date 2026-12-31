import {
  availableProjectListEnvelope,
  historyEnvelope,
  accessMutationEnvelope,
  projectEnvelope,
  projectInvitationListEnvelope,
  projectListEnvelope,
  projectOrganizationsEnvelope,
  type HandlerInput,
  type projectsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { inAccessScope, pageQuery } from "#/modules/page-query.ts";
import { http } from "#/transport/http/index.ts";

type Contract = typeof projectsContract;
type Input<M extends keyof Contract> = HandlerInput<Contract[M]>;

const project = (id: string): `/${string}` => `/projects/${encodeURIComponent(id)}`;

/** The Projects of an Organization and their lifecycle. */
export class Projects implements ContractHandler<Contract> {
  list({ accessScope }: Input<"list">, { signal }: HandlerContext) {
    return http.get(inAccessScope("/projects", accessScope), { signal, schema: projectListEnvelope });
  }

  available(_input: Input<"available">, { signal }: HandlerContext) {
    return http.get("/me/projects", { signal, schema: availableProjectListEnvelope });
  }

  availableAt({ organizationKey, projectKey }: Input<"availableAt">, { signal }: HandlerContext) {
    const query = new URLSearchParams({ organizationKey, projectKey });

    return http.get(`/me/projects?${query.toString()}`, { signal, schema: availableProjectListEnvelope });
  }

  create({ accessScope, ...body }: Input<"create">, { signal }: HandlerContext) {
    return http.post(inAccessScope("/projects", accessScope), { signal, schema: projectEnvelope, body });
  }

  rename({ id, name, accessScope }: Input<"rename">, { signal }: HandlerContext) {
    return http.patch(inAccessScope(project(id), accessScope), { signal, schema: projectEnvelope, body: { name } });
  }

  archive({ id, accessScope }: Input<"archive">, { signal }: HandlerContext) {
    return http.post(inAccessScope(`${project(id)}/archive`, accessScope), { signal, schema: projectEnvelope });
  }

  restore({ id, accessScope }: Input<"restore">, { signal }: HandlerContext) {
    return http.post(inAccessScope(`${project(id)}/restore`, accessScope), { signal, schema: projectEnvelope });
  }

  history({ id, accessScope, ...page }: Input<"history">, { signal }: HandlerContext) {
    const path: `/${string}` = `${project(id)}/history?${pageQuery(page)}`;

    return http.get(inAccessScope(path, accessScope), { signal, schema: historyEnvelope });
  }

  organizations({ id, accessScope }: Input<"organizations">, { signal }: HandlerContext) {
    return http.get(inAccessScope(`${project(id)}/organizations`, accessScope), {
      signal,
      schema: projectOrganizationsEnvelope,
    });
  }

  invite({ id, accessScope, ...body }: Input<"invite">, { signal }: HandlerContext) {
    return http.post(inAccessScope(`${project(id)}/invitations`, accessScope), {
      signal,
      schema: projectOrganizationsEnvelope,
      body,
    });
  }

  withdrawInvitation({ id, invitationId, accessScope }: Input<"withdrawInvitation">, { signal }: HandlerContext) {
    return http.delete(inAccessScope(`${project(id)}/invitations/${encodeURIComponent(invitationId)}`, accessScope), {
      signal,
      schema: projectOrganizationsEnvelope,
    });
  }

  becomeContributor({ id, accessScope }: Input<"becomeContributor">, { signal }: HandlerContext) {
    return http.post(inAccessScope(`${project(id)}/contributor`, accessScope), {
      signal,
      schema: projectOrganizationsEnvelope,
    });
  }

  endParticipation({ id, endedOrganizationId, accessScope }: Input<"endParticipation">, { signal }: HandlerContext) {
    const path: `/${string}` = `${project(id)}/organizations/${encodeURIComponent(endedOrganizationId)}`;

    return http.delete(inAccessScope(path, accessScope), { signal, schema: accessMutationEnvelope });
  }

  invitations({ accessScope }: Input<"invitations">, { signal }: HandlerContext) {
    return http.get(inAccessScope("/project-invitations", accessScope), {
      signal,
      schema: projectInvitationListEnvelope,
    });
  }

  acceptInvitation({ invitationId, accessScope }: Input<"acceptInvitation">, { signal }: HandlerContext) {
    const path: `/${string}` = `/project-invitations/${encodeURIComponent(invitationId)}/accept`;

    return http.post(inAccessScope(path, accessScope), { signal, schema: accessMutationEnvelope });
  }

  declineInvitation({ invitationId, accessScope }: Input<"declineInvitation">, { signal }: HandlerContext) {
    const path: `/${string}` = `/project-invitations/${encodeURIComponent(invitationId)}/decline`;

    return http.post(inAccessScope(path, accessScope), { signal, schema: accessMutationEnvelope });
  }
}
