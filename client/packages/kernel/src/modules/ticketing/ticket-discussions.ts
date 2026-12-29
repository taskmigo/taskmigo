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
  list({ organizationId, ticketId, order, ...page }: HandlerInput<Contract["list"]>, { signal }: HandlerContext) {
    return http.get(`${discussionsPath(ticketId)}?${pageQuery(page)}&order=${order}`, {
      signal,
      organizationId,
      schema: discussionListEnvelope,
    });
  }

  get({ organizationId, ...discussion }: HandlerInput<Contract["get"]>, { signal }: HandlerContext) {
    return http.get(discussionPath(discussion), { signal, organizationId, schema: discussionEnvelope });
  }

  create({ organizationId, ticketId, ...body }: HandlerInput<Contract["create"]>, { signal }: HandlerContext) {
    return http.post(discussionsPath(ticketId), { signal, organizationId, schema: discussionCreationEnvelope, body });
  }

  listComments(
    { organizationId, page, pageSize, order, ...discussion }: HandlerInput<Contract["listComments"]>,
    { signal }: HandlerContext,
  ) {
    return http.get(`${discussionPath(discussion)}/comments?${pageQuery({ page, pageSize })}&order=${order}`, {
      signal,
      organizationId,
      schema: discussionCommentListEnvelope,
    });
  }

  addComment(
    { organizationId, body, ...discussion }: HandlerInput<Contract["addComment"]>,
    { signal }: HandlerContext,
  ) {
    return http.post(`${discussionPath(discussion)}/comments`, {
      signal,
      organizationId,
      schema: discussionCreationEnvelope,
      body: { body },
    });
  }

  editComment(
    { organizationId, commentId, ...body }: HandlerInput<Contract["editComment"]>,
    { signal }: HandlerContext,
  ) {
    return http.patch(commentPath(commentId), { signal, organizationId, schema: commentChangeEnvelope, body });
  }

  deleteComment({ organizationId, commentId }: HandlerInput<Contract["deleteComment"]>, { signal }: HandlerContext) {
    return http.delete(commentPath(commentId), { signal, organizationId, schema: commentChangeEnvelope });
  }

  restoreComment({ organizationId, commentId }: HandlerInput<Contract["restoreComment"]>, { signal }: HandlerContext) {
    return http.post(`${commentPath(commentId)}/restore`, { signal, organizationId, schema: commentChangeEnvelope });
  }

  listRevisions(
    { organizationId, commentId, ...discussion }: HandlerInput<Contract["listRevisions"]>,
    { signal }: HandlerContext,
  ) {
    return http.get(`${discussionPath(discussion)}/comments/${encodeURIComponent(commentId)}/revisions`, {
      signal,
      organizationId,
      schema: commentRevisionListEnvelope,
    });
  }
}
