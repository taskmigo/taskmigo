import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, organizationScope, resourceEnvelope } from "#/contracts/resource.ts";

const resourceId = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9_-]+$/);

const instant = z.iso.datetime({ offset: true });

/** The name is missing when the account no longer has one that may be shown. */
const discussionAuthor = z.object({ id: z.string(), displayName: z.string().nullish() });

const discussionSummary = z.object({
  id: resourceId,
  title: z.string(),
  author: discussionAuthor,
  createdAt: instant,
  lastActivityAt: instant,
  commentCount: z.number().int().nonnegative(),
});

const discussion = discussionSummary.extend({ description: z.string() });

/** The order by creation time: `asc` shows the oldest first. */
export const sortOrder = z.enum(["asc", "desc"]);

const commentDeletion = z.object({
  deletedAt: instant,
  deletedBy: discussionAuthor,
  expiresAt: instant,
  purged: z.boolean(),
  restorable: z.boolean(),
});

const discussionComment = z.object({
  id: resourceId,
  author: discussionAuthor,
  /** Missing while the comment is deleted. */
  body: z.string().nullish(),
  createdAt: instant,
  version: z.number().int().nonnegative(),
  editedAt: instant.nullish(),
  deletion: commentDeletion.nullish(),
  permissions: z.object({ edit: z.boolean(), delete: z.boolean(), restore: z.boolean() }),
});

const commentRevision = z.object({
  number: z.number().int().positive(),
  body: z.string(),
  editor: discussionAuthor,
  createdAt: instant,
});

export type SortOrder = z.infer<typeof sortOrder>;
export type CommentRevision = z.infer<typeof commentRevision>;
export type DiscussionAuthor = z.infer<typeof discussionAuthor>;
export type DiscussionSummary = z.infer<typeof discussionSummary>;
export type Discussion = z.infer<typeof discussion>;
export type DiscussionComment = z.infer<typeof discussionComment>;

export const discussionListEnvelope = resourceEnvelope(z.array(discussionSummary));
export const discussionEnvelope = resourceEnvelope(discussion);
export const discussionCommentListEnvelope = resourceEnvelope(z.array(discussionComment));
export const discussionCreationEnvelope = resourceEnvelope(z.object({ id: resourceId }));
export const commentRevisionListEnvelope = resourceEnvelope(z.array(commentRevision));
export const commentChangeEnvelope = resourceEnvelope(z.unknown());

const ticketInput = organizationScope.extend({ ticketId: resourceId });
const discussionInput = ticketInput.extend({ discussionId: resourceId });
const commentInput = organizationScope.extend({ commentId: resourceId });

export const ticketDiscussionsContract = defineService({
  list: {
    input: offsetPage.extend({ ...ticketInput.shape, order: sortOrder }),
    output: httpResult(discussionListEnvelope),
  },
  get: { input: discussionInput, output: httpResult(discussionEnvelope) },
  create: {
    input: ticketInput.extend({ title: z.string().min(1), description: z.string().min(1) }),
    output: httpResult(discussionCreationEnvelope),
  },
  listComments: {
    input: offsetPage.extend({ ...discussionInput.shape, order: sortOrder }),
    output: httpResult(discussionCommentListEnvelope),
  },
  addComment: {
    input: discussionInput.extend({ body: z.string().min(1) }),
    output: httpResult(discussionCreationEnvelope),
  },
  editComment: {
    input: commentInput.extend({ body: z.string().min(1), version: z.number().int().nonnegative() }),
    output: httpResult(commentChangeEnvelope),
  },
  deleteComment: { input: commentInput, output: httpResult(commentChangeEnvelope) },
  restoreComment: { input: commentInput, output: httpResult(commentChangeEnvelope) },
  listRevisions: {
    input: discussionInput.extend({ commentId: resourceId }),
    output: httpResult(commentRevisionListEnvelope),
  },
});
