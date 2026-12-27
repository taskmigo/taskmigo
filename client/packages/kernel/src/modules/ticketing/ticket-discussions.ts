import {
  commentChangeEnvelope,
  commentRevisionListEnvelope,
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

const commentPath = (commentId: string) => `/ticket-comments/${encodeURIComponent(commentId)}` as const;

/** Discussions of one Ticket and the comments in them. */
export class TicketDiscussions implements ContractHandler<Contract> {
  list({ ticketId, order, ...page }: HandlerInput<Contract["list"]>, { signal }: HandlerContext) {
    return http.get(`${discussionsPath(ticketId)}?${pageQuery(page)}&order=${order}`, {
      signal,
      schema: discussionListEnvelope,
    });
  }

  get(input: HandlerInput<Contract["get"]>, { signal }: HandlerContext) {
    return http.get(discussionPath(input), { signal, schema: discussionEnvelope });
  }

  create({ ticketId, ...body }: HandlerInput<Contract["create"]>, { signal }: HandlerContext) {
    return http.post(discussionsPath(ticketId), { signal, schema: discussionCreationEnvelope, body });
  }

  listComments(
    { page, pageSize, order, ...discussion }: HandlerInput<Contract["listComments"]>,
    { signal }: HandlerContext,
  ) {
    return http.get(`${discussionPath(discussion)}/comments?${pageQuery({ page, pageSize })}&order=${order}`, {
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

  editComment({ commentId, ...body }: HandlerInput<Contract["editComment"]>, { signal }: HandlerContext) {
    return http.patch(commentPath(commentId), { signal, schema: commentChangeEnvelope, body });
  }

  deleteComment({ commentId }: HandlerInput<Contract["deleteComment"]>, { signal }: HandlerContext) {
    return http.delete(commentPath(commentId), { signal, schema: commentChangeEnvelope });
  }

  restoreComment({ commentId }: HandlerInput<Contract["restoreComment"]>, { signal }: HandlerContext) {
    return http.post(`${commentPath(commentId)}/restore`, { signal, schema: commentChangeEnvelope });
  }

  listRevisions({ commentId, ...discussion }: HandlerInput<Contract["listRevisions"]>, { signal }: HandlerContext) {
    return http.get(`${discussionPath(discussion)}/comments/${encodeURIComponent(commentId)}/revisions`, {
      signal,
      schema: commentRevisionListEnvelope,
    });
  }
}
