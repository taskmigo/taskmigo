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
  list(
    { organizationId, projectId, ticketId, order, ...page }: HandlerInput<Contract["list"]>,
    { signal }: HandlerContext,
  ) {
    return http.get(`${discussionsPath(ticketId)}?${pageQuery(page)}&order=${order}`, {
      signal,
      organizationId,
      projectId,
      schema: discussionListEnvelope,
    });
  }

  get({ organizationId, projectId, ...discussion }: HandlerInput<Contract["get"]>, { signal }: HandlerContext) {
    return http.get(discussionPath(discussion), { signal, organizationId, projectId, schema: discussionEnvelope });
  }

  create(
    { organizationId, projectId, ticketId, ...body }: HandlerInput<Contract["create"]>,
    { signal }: HandlerContext,
  ) {
    return http.post(discussionsPath(ticketId), {
      signal,
      organizationId,
      projectId,
      schema: discussionCreationEnvelope,
      body,
    });
  }

  listComments(
    { organizationId, projectId, page, pageSize, order, ...discussion }: HandlerInput<Contract["listComments"]>,
    { signal }: HandlerContext,
  ) {
    return http.get(`${discussionPath(discussion)}/comments?${pageQuery({ page, pageSize })}&order=${order}`, {
      signal,
      organizationId,
      projectId,
      schema: discussionCommentListEnvelope,
    });
  }

  addComment(
    { organizationId, projectId, body, ...discussion }: HandlerInput<Contract["addComment"]>,
    { signal }: HandlerContext,
  ) {
    return http.post(`${discussionPath(discussion)}/comments`, {
      signal,
      organizationId,
      projectId,
      schema: discussionCreationEnvelope,
      body: { body },
    });
  }

  editComment(
    { organizationId, projectId, commentId, ...body }: HandlerInput<Contract["editComment"]>,
    { signal }: HandlerContext,
  ) {
    return http.patch(commentPath(commentId), {
      signal,
      organizationId,
      projectId,
      schema: commentChangeEnvelope,
      body,
    });
  }

  deleteComment(
    { organizationId, projectId, commentId }: HandlerInput<Contract["deleteComment"]>,
    { signal }: HandlerContext,
  ) {
    return http.delete(commentPath(commentId), { signal, organizationId, projectId, schema: commentChangeEnvelope });
  }

  restoreComment(
    { organizationId, projectId, commentId }: HandlerInput<Contract["restoreComment"]>,
    { signal }: HandlerContext,
  ) {
    return http.post(`${commentPath(commentId)}/restore`, {
      signal,
      organizationId,
      projectId,
      schema: commentChangeEnvelope,
    });
  }

  listRevisions(
    { organizationId, projectId, commentId, ...discussion }: HandlerInput<Contract["listRevisions"]>,
    { signal }: HandlerContext,
  ) {
    return http.get(`${discussionPath(discussion)}/comments/${encodeURIComponent(commentId)}/revisions`, {
      signal,
      organizationId,
      projectId,
      schema: commentRevisionListEnvelope,
    });
  }
}
