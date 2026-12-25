import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";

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

const discussionComment = z.object({
  id: resourceId,
  author: discussionAuthor,
  body: z.string(),
  createdAt: instant,
});

export type DiscussionAuthor = z.infer<typeof discussionAuthor>;
export type DiscussionSummary = z.infer<typeof discussionSummary>;
export type Discussion = z.infer<typeof discussion>;
export type DiscussionComment = z.infer<typeof discussionComment>;

export const discussionListEnvelope = resourceEnvelope(z.array(discussionSummary));
export const discussionEnvelope = resourceEnvelope(discussion);
export const discussionCommentListEnvelope = resourceEnvelope(z.array(discussionComment));
export const discussionCreationEnvelope = resourceEnvelope(z.object({ id: resourceId }));

const discussionId = z.strictObject({ ticketId: resourceId, discussionId: resourceId });

export const ticketDiscussionsContract = defineService({
  list: { input: offsetPage.extend({ ticketId: resourceId }), output: httpResult(discussionListEnvelope) },
  get: { input: discussionId, output: httpResult(discussionEnvelope) },
  create: {
    input: z.strictObject({ ticketId: resourceId, title: z.string().min(1), description: z.string().min(1) }),
    output: httpResult(discussionCreationEnvelope),
  },
  listComments: {
    input: offsetPage.extend(discussionId.shape),
    output: httpResult(discussionCommentListEnvelope),
  },
  addComment: {
    input: discussionId.extend({ body: z.string().min(1) }),
    output: httpResult(discussionCreationEnvelope),
  },
});
