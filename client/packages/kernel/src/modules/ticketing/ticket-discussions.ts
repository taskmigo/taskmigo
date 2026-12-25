import {
  discussionCommentListEnvelope,
  discussionCreationEnvelope,
  discussionEnvelope,
  discussionListEnvelope,
  type HandlerInput,
  type ticketDiscussionsContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { pageQuery } from "#/modules/page-query.ts";
import { http } from "#/transport/http/index.ts";

type Contract = typeof ticketDiscussionsContract;

const discussionsPath = (ticketId: string) => `/tickets/${encodeURIComponent(ticketId)}/discussions` as const;

const discussionPath = ({ ticketId, discussionId }: { ticketId: string; discussionId: string }) =>
  `${discussionsPath(ticketId)}/${encodeURIComponent(discussionId)}` as const;

/** Discussions of one Ticket and the comments in them. */
export class TicketDiscussions implements ContractHandler<Contract> {
  list({ ticketId, ...page }: HandlerInput<Contract["list"]>, { signal }: HandlerContext) {
    return http.get(`${discussionsPath(ticketId)}?${pageQuery(page)}`, { signal, schema: discussionListEnvelope });
  }

  get(input: HandlerInput<Contract["get"]>, { signal }: HandlerContext) {
    return http.get(discussionPath(input), { signal, schema: discussionEnvelope });
  }

  create({ ticketId, ...body }: HandlerInput<Contract["create"]>, { signal }: HandlerContext) {
    return http.post(discussionsPath(ticketId), { signal, schema: discussionCreationEnvelope, body });
  }

  listComments({ page, pageSize, ...discussion }: HandlerInput<Contract["listComments"]>, { signal }: HandlerContext) {
    return http.get(`${discussionPath(discussion)}/comments?${pageQuery({ page, pageSize })}`, {
      signal,
      schema: discussionCommentListEnvelope,
    });
  }

  addComment({ body, ...discussion }: HandlerInput<Contract["addComment"]>, { signal }: HandlerContext) {
    return http.post(`${discussionPath(discussion)}/comments`, {
      signal,
      schema: discussionCreationEnvelope,
      body: { body },
    });
  }
}
