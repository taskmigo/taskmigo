import { defineUIResource, defineUIResourceFamily } from "#/internal/shared/ui-access/define.ts";

/** A custom Field is decided on each screen that uses it, so that hiding it on one says nothing about another. */
export const ticketFieldFamilies = {
  create: defineUIResourceFamily({
    id: "tickets.create.custom-fields",
    label: "Custom fields when creating a ticket",
    context: "work",
  }),
  detail: defineUIResourceFamily({
    id: "tickets.detail.custom-fields",
    label: "Custom fields of a ticket",
    context: "work",
  }),
  edit: defineUIResourceFamily({
    id: "tickets.edit.custom-fields",
    label: "Custom fields when editing a ticket",
    context: "work",
  }),
  history: defineUIResourceFamily({
    id: "tickets.history.custom-fields",
    label: "Custom fields in ticket history",
    context: "work",
  }),
  filter: defineUIResourceFamily({
    id: "tickets.filter.custom-fields",
    label: "Custom fields in the ticket filter",
    context: "work",
  }),
  sort: defineUIResourceFamily({
    id: "tickets.sort.custom-fields",
    label: "Custom fields to sort tickets by",
    context: "work",
  }),
} as const;

export const ticketParts = {
  edit: defineUIResource({ id: "tickets.detail.actions.edit", label: "Edit a ticket", context: "work" }),
  discussions: defineUIResource({
    id: "tickets.detail.discussions",
    label: "Discussions of a ticket",
    context: "work",
  }),
  history: defineUIResource({ id: "tickets.detail.history", label: "History of a ticket", context: "work" }),
  createDiscussion: defineUIResource({
    id: "tickets.detail.actions.create-discussion",
    label: "Start a discussion",
    context: "work",
  }),
  addComment: defineUIResource({
    id: "tickets.detail.actions.comment",
    label: "Write a comment",
    context: "work",
  }),
  editComment: defineUIResource({
    id: "tickets.detail.actions.edit-comment",
    label: "Edit a comment",
    context: "work",
  }),
  deleteComment: defineUIResource({
    id: "tickets.detail.actions.delete-comment",
    label: "Delete a comment",
    context: "work",
  }),
  restoreComment: defineUIResource({
    id: "tickets.detail.actions.restore-comment",
    label: "Restore a comment",
    context: "work",
  }),
  commentRevisions: defineUIResource({
    id: "tickets.detail.comment-revisions",
    label: "Revision history of a comment",
    context: "work",
  }),
} as const;
