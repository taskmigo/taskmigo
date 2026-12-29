import {
  historyEnvelope,
  organizationEnvelope,
  organizationListEnvelope,
  type HandlerInput,
  type organizationsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { pageQuery } from "#/modules/page-query.ts";
import { http } from "#/transport/http/index.ts";

type Contract = typeof organizationsContract;

const organizationPath = (id: string) => `/organizations/${encodeURIComponent(id)}` as const;

/** The Organizations of the Instance and their place in the hierarchy. */
export class Organizations implements ContractHandler<Contract> {
  list(_input: HandlerInput<Contract["list"]>, { signal }: HandlerContext) {
    return http.get("/organizations", { signal, schema: organizationListEnvelope });
  }

  available(_input: HandlerInput<Contract["available"]>, { signal }: HandlerContext) {
    return http.get("/me/organizations", { signal, schema: organizationListEnvelope });
  }

  create(input: HandlerInput<Contract["create"]>, { signal }: HandlerContext) {
    return http.post("/organizations", { signal, schema: organizationEnvelope, body: input });
  }

  rename({ id, name }: HandlerInput<Contract["rename"]>, { signal }: HandlerContext) {
    return http.patch(organizationPath(id), { signal, schema: organizationEnvelope, body: { name } });
  }

  move({ id, parentId }: HandlerInput<Contract["move"]>, { signal }: HandlerContext) {
    return http.put(`${organizationPath(id)}/parent`, { signal, schema: organizationEnvelope, body: { parentId } });
  }

  archive({ id }: HandlerInput<Contract["archive"]>, { signal }: HandlerContext) {
    return http.post(`${organizationPath(id)}/archive`, { signal, schema: organizationEnvelope });
  }

  restore({ id }: HandlerInput<Contract["restore"]>, { signal }: HandlerContext) {
    return http.post(`${organizationPath(id)}/restore`, { signal, schema: organizationEnvelope });
  }

  history({ id, ...page }: HandlerInput<Contract["history"]>, { signal }: HandlerContext) {
    return http.get(`${organizationPath(id)}/history?${pageQuery(page)}`, { signal, schema: historyEnvelope });
  }
}
