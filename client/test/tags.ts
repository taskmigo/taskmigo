// The names of the tags that a Vitest test can declare. Use these constants instead of writing a name: a misspelled
// constant, and with the type in vitest-meta.d.ts a misspelled name, does not type check.

/** The features of testing/features.json. */
export const Features = {
  Access: "feature/access",
  Architecture: "feature/architecture",
  Audit: "feature/audit",
  Authentication: "feature/authentication",
  Email: "feature/email",
  General: "feature/general",
  Installation: "feature/installation",
  Organizations: "feature/organizations",
  People: "feature/people",
  Platform: "feature/platform",
  Search: "feature/search",
  TicketFields: "feature/ticket-fields",
  TicketTypes: "feature/ticket-types",
  Tickets: "feature/tickets",
  Tooling: "feature/tooling",
  UiKit: "feature/ui-kit",
} as const;

/** The browser profiles, see docs/engineering/standards/test-layers.md#browser-profiles. */
export const Browsers = { Fine: "browser:fine", Touch: "browser:touch" } as const;

export type TagName = (typeof Features)[keyof typeof Features] | (typeof Browsers)[keyof typeof Browsers];
