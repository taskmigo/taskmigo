import {
  availableProjectListEnvelope,
  historyEnvelope,
  projectEnvelope,
  projectListEnvelope,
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
}
