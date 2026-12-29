import { defineUIResource, defineUIResourceFamily } from "#/internal/shared/ui-access/define.ts";

/** A custom Field is decided on each screen that uses it, so that hiding it on one says nothing about another. */
export const ticketFieldFamilies = {
  create: defineUIResourceFamily({
    id: "tickets.create.custom-fields",
    label: "Custom fields when creating a ticket",
    context: "organization",
  }),
  detail: defineUIResourceFamily({
    id: "tickets.detail.custom-fields",
    label: "Custom fields of a ticket",
    context: "organization",
  }),
  edit: defineUIResourceFamily({
    id: "tickets.edit.custom-fields",
    label: "Custom fields when editing a ticket",
    context: "organization",
  }),
  history: defineUIResourceFamily({
    id: "tickets.history.custom-fields",
    label: "Custom fields in ticket history",
    context: "organization",
  }),
  filter: defineUIResourceFamily({
    id: "tickets.filter.custom-fields",
    label: "Custom fields in the ticket filter",
    context: "organization",
  }),
  sort: defineUIResourceFamily({
    id: "tickets.sort.custom-fields",
    label: "Custom fields to sort tickets by",
    context: "organization",
  }),
} as const;

export const ticketParts = {
  edit: defineUIResource({ id: "tickets.detail.actions.edit", label: "Edit a ticket", context: "organization" }),
  discussions: defineUIResource({
    id: "tickets.detail.discussions",
    label: "Discussions of a ticket",
    context: "organization",
  }),
  history: defineUIResource({ id: "tickets.detail.history", label: "History of a ticket", context: "organization" }),
  createDiscussion: defineUIResource({
    id: "tickets.detail.actions.create-discussion",
    label: "Start a discussion",
    context: "organization",
  }),
  addComment: defineUIResource({
    id: "tickets.detail.actions.comment",
    label: "Write a comment",
    context: "organization",
  }),
  editComment: defineUIResource({
    id: "tickets.detail.actions.edit-comment",
    label: "Edit a comment",
    context: "organization",
  }),
  deleteComment: defineUIResource({
    id: "tickets.detail.actions.delete-comment",
    label: "Delete a comment",
    context: "organization",
  }),
  restoreComment: defineUIResource({
    id: "tickets.detail.actions.restore-comment",
    label: "Restore a comment",
    context: "organization",
  }),
  commentRevisions: defineUIResource({
    id: "tickets.detail.comment-revisions",
    label: "Revision history of a comment",
    context: "organization",
  }),
} as const;
