import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope, useDialogs } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import { ticketParts } from "#/features/ticketing/tickets/ticket-parts.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { TicketActivity } from "../tickets/TicketActivity.tsx";
import { initialDiscussions } from "./discussion-state.ts";
import { Browsers, Features } from "../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

const jane = { id: "jane", displayName: "Jane Miller" };
const instant = (minute: number) => new Date(Date.UTC(2026, 11, 25, 2, minute)).toISOString();

interface StoredDiscussion {
  id: string;
  title: string;
  description: string;
  author: { id: string; displayName?: string };
  createdAt: string;
  lastActivityAt: string;
  commentCount: number;
}

const discussion = (id: string, title: string): StoredDiscussion => ({
  id,
  title,
  description: `About ${title}`,
  author: jane,
  createdAt: instant(0),
  lastActivityAt: instant(0),
  commentCount: 0,
});

interface StoredComment {
  id: string;
  createdAt: string;
  revisions: string[];
  editedAt?: string;
  deleted: boolean;
  /** Written by another person, so the viewer may neither change nor remove it. */
  others?: boolean;
}

const storedComment = (body: string, index: number): StoredComment => ({
  id: `c${index}`,
  createdAt: instant(index),
  revisions: [body],
  deleted: false,
});

/** A comment as the server lists it; a deleted one has no text. */
function listed({ id, createdAt, revisions, editedAt, deleted, others = false }: StoredComment) {
  const common = { id, author: jane, createdAt, version: revisions.length - 1 };

  return deleted
    ? {
        ...common,
        deletion: {
          deletedAt: instant(30),
          deletedBy: jane,
          expiresAt: instant(50),
          purged: false,
          restorable: true,
        },
        permissions: { edit: false, delete: false, restore: true },
      }
    : { ...common, body: revisions.at(-1), editedAt, permissions: { edit: !others, delete: !others, restore: false } };
}

const account = {
  language: "en",
  themeColor: "indigo",
  commentOrder: "desc",
  discussionOrder: "desc",
  timeZone: "UTC",
  timeZoneRules: { name: "UTC", initialOffset: 0, changes: [] },
};

const pageOf = <T,>(items: T[], current: number) => items.slice((current - 1) * 20, current * 20);

const inOrder = <Item,>(items: Item[], order: string) => (order === "desc" ? items.toReversed() : items);

/** Answers like the server; `fail` makes one operation answer an HTTP status and `hold` keeps new texts unanswered. */
function createServer(discussions: StoredDiscussion[], comments: string[] = []) {
  const failures = new Map<string, number>();
  const texts = comments.map((body, index) => storedComment(body, index));
  const find = (commentId: string) => texts.find(({ id }) => id === commentId) as StoredComment;

  const change = (operation: string, commentId: string, apply: (comment: StoredComment) => void) =>
    answer(operation, () => {
      apply(find(commentId));

      return { id: commentId };
    });

  let held = Promise.resolve();

  const answer = (operation: string, create: () => unknown, totalItems = 0) => {
    const status = failures.get(operation);

    return status === undefined
      ? {
          ok: true,
          value: {
            success: true,
            data: create(),
            meta: {
              pagination: {
                type: "offset",
                offset: { currentPage: 1, pageSize: 20, totalItems, totalPages: Math.ceil(totalItems / 20) },
              },
            },
          },
        }
      : { ok: false, status };
  };

  const sdk = {
    tickets: { history: async () => answer("history", () => []) },
    accountSettings: {
      get: async () => ({ ok: true, value: { success: true, data: account, meta: {} } }),
      change: vi.fn(),
    },
    ticketDiscussions: {
      list: async (input: { page: number }) =>
        answer("list", () => pageOf(discussions, input.page), discussions.length),
      get: async ({ discussionId }: { discussionId: string }) =>
        answer("get", () => ({
          ...discussions.find(({ id }) => id === discussionId),
          commentCount: texts.length,
        })),
      create: vi.fn(async (input: { title: string; description: string }) => {
        await held;

        return answer("create", () => {
          discussions.unshift({ ...discussion("created", input.title), description: input.description });

          return { id: "created" };
        });
      }),
      listComments: async (input: { page: number; order: string }) =>
        answer(
          "listComments",
          () => pageOf(inOrder(texts, input.order), input.page).map((comment) => listed(comment)),
          texts.length,
        ),
      addComment: vi.fn(async ({ body }: { body: string }) => {
        await held;

        return answer("addComment", () => {
          texts.push(storedComment(body, texts.length));

          return { id: "added" };
        });
      }),
      editComment: vi.fn(async ({ commentId, body }: { commentId: string; body: string }) =>
        change("editComment", commentId, (comment) => {
          comment.revisions.push(body);
          comment.editedAt = instant(40);
        }),
      ),
      deleteComment: vi.fn(async ({ commentId }: { commentId: string }) =>
        change("deleteComment", commentId, (comment) => {
          comment.deleted = true;
        }),
      ),
      restoreComment: vi.fn(async ({ commentId }: { commentId: string }) =>
        change("restoreComment", commentId, (comment) => {
          comment.deleted = false;
        }),
      ),
      listRevisions: async ({ commentId }: { commentId: string }) =>
        answer("listRevisions", () =>
          find(commentId).revisions.map((body, index) => ({
            number: index + 1,
            body,
            editor: jane,
            createdAt: instant(index),
          })),
        ),
    },
  };

  return {
    sdk,
    texts,
    fail: (operation: string, status: number) => failures.set(operation, status),
    recover: () => failures.clear(),
    hold: () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      held = promise;

      return resolve;
    },
  };
}

function Activity() {
  const [discussions, setDiscussions] = useState(initialDiscussions);
  const { confirm } = useDialogs();
  const question = { title: "Leave?", description: "", confirmLabel: "Yes", cancelLabel: "Stay" };

  return (
    <>
      <button type="button" onClick={() => void confirm(question)}>
        Leave
      </button>
      <TicketActivity ticketId="ticket" fields={[]} discussions={discussions} onDiscussionsChange={setDiscussions} />
    </>
  );
}

/** Hides the `revoked` parts once its button is pressed, like a later reading of the decisions. */
function Revocable({ revoked, children }: { revoked: readonly string[]; children: ReactNode }) {
  const [denied, setDenied] = useState<readonly string[]>([]);

  return (
    <>
      <button type="button" onClick={() => setDenied(revoked)}>
        Revoke
      </button>
      <DecidedUi denied={denied}>{children}</DecidedUi>
    </>
  );
}

function open(server: ReturnType<typeof createServer>, readOnly = false, denied: readonly string[] = []) {
  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SDKProvider sdk={server.sdk as never}>
          <DialogScope>
            <WorkOrganizationContext value={{ readOnly }}>
              <DecidedUi denied={denied}>
                <Activity />
              </DecidedUi>
            </WorkOrganizationContext>
          </DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
}

const button = (name: string, options?: { exact: boolean }) => page.getByRole("button", { name, ...options });
const comments = page.getByRole("region", { name: "Comments" }).getByRole("article");

/** Both clicks arrive before the page renders again, like a double click on a busy page. */
function clickTwice(target: HTMLElement) {
  target.click();
  target.click();
}

/** Enters text in the Markdown editor as source, where it stays exactly as typed. */
async function write(label: string, text: string) {
  await userEvent.click(button("Markdown"));
  await userEvent.fill(page.getByRole("textbox", { name: label }), text);
}

const meta = { requirement: ["TICKET-UI-0006"] };

test(
  "an empty Ticket invites the first discussion, which opens once it is created",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0086:zk_uOs8a", "TICKET-SCREENS-TC-0099:vIcnyR_8"] },
  },
  async () => {
    const server = createServer([]);
    open(server);

    await expect.element(page.getByText("No discussions yet")).toBeVisible();
    await userEvent.click(button("New discussion"));
    await expect.element(page.getByRole("heading", { name: "New discussion" })).toHaveFocus();
    await expect.element(button("New discussion", { exact: false })).not.toBeInTheDocument();

    await userEvent.fill(page.getByLabelText("Title"), "Root cause");
    await userEvent.click(button("Create discussion"));
    await expect.element(page.getByRole("alert")).toMatchTextContent("Enter Description.");
    expect(server.sdk.ticketDiscussions.create).not.toHaveBeenCalled();

    await write("Description", "Seen **twice**");
    server.fail("create", 403);
    await userEvent.click(button("Create discussion"));
    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to create discussion");
    await expect.element(page.getByLabelText("Title")).toHaveValue("Root cause");

    server.recover();
    await userEvent.click(button("Create discussion"));
    await expect.element(page.getByRole("heading", { name: "Root cause" })).toHaveFocus();
    await expect.element(page.getByText("twice")).toBeVisible();

    expect(server.sdk.ticketDiscussions.create).toHaveBeenLastCalledWith({
      ticketId: "ticket",
      title: "Root cause",
      description: "Seen **twice**",
    });

    await userEvent.click(button("Back to discussions"));
    await expect.element(page.getByRole("button", { name: /Root cause/ })).toBeVisible();
  },
);

test(
  "a new comment is shown on its page, and a refused one keeps its text",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0088:vSkhGtwE", "TICKET-SCREENS-TC-0101:UizRY4Uo"] },
  },
  async () => {
    const server = createServer(
      [discussion("one", "Rollback")],
      Array.from({ length: 20 }, (_, index) => `Comment ${index + 1}`),
    );

    open(server);

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(page.getByText("About Rollback")).toBeVisible();
    await expect.element(comments.first()).toMatchTextContent("Jane Miller");
    await expect.element(comments.first()).toMatchTextContent("Comment 20");
    expect(comments.elements()).toHaveLength(20);

    await userEvent.click(button("Write a comment"));
    await write("Add a comment", "Done");
    server.fail("addComment", 403);
    await userEvent.click(button("Comment"));
    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to add comment");
    await expect.element(page.getByRole("textbox", { name: "Add a comment" })).toHaveTextContent("Done");

    server.recover();
    await userEvent.click(button("Comment"));
    await expect.element(page.getByRole("button", { name: "Page 1" })).toHaveAttribute("aria-current", "page");
    await expect.element(comments.first()).toMatchTextContent("Done");
    await expect.element(page.getByText("21 comments")).toBeVisible();
    await expect.element(button("Write a comment")).toHaveFocus();
  },
);

test(
  "an unsent comment survives other views and is dropped only when confirmed",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0089:W8yb3WiE", "TICKET-SCREENS-TC-0106:oluyyiyl"] },
  },
  async () => {
    open(createServer([discussion("one", "Rollback")]));

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await userEvent.click(button("Write a comment"));
    await write("Add a comment", "Half a thought");

    await userEvent.click(page.getByRole("tab", { name: "History" }));
    await expect.element(button("New discussion", { exact: false })).not.toBeInTheDocument();
    await userEvent.click(page.getByRole("tab", { name: "Discussions" }));
    await userEvent.click(button("Back to discussions"));
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(page.getByText("Half a thought")).toBeVisible();

    await userEvent.click(button("Cancel"));
    await userEvent.click(button("Keep writing"));
    await expect.element(page.getByText("Half a thought")).toBeVisible();
    await userEvent.click(button("Cancel"));
    await userEvent.click(button("Discard"));
    await expect.element(button("Write a comment")).toHaveFocus();
    await expect.element(page.getByText("Half a thought", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "a late answer clears only the text that was sent",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0093:tabM5oX-"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")]);
    const release = server.hold();
    open(server);

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await userEvent.click(button("Write a comment"));
    await write("Add a comment", "Sent slowly");
    await userEvent.click(button("Comment"));
    await userEvent.click(button("Back to discussions"));
    await userEvent.click(button("New discussion"));
    await userEvent.fill(page.getByLabelText("Title"), "Next topic");

    release();
    await expect.poll(() => server.sdk.ticketDiscussions.addComment.mock.settledResults).toHaveLength(1);
    await expect.element(page.getByLabelText("Title")).toHaveValue("Next topic");
    await userEvent.click(button("Cancel"));
    await userEvent.click(button("Keep writing"));
    await expect.element(page.getByLabelText("Title")).toHaveValue("Next topic");
  },
);

test(
  "a comment is sent once, and its answer is shown after coming back",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: {
      ...meta,
      testcase: [
        "TICKET-SCREENS-TC-0091:AKRbWKeM",
        "TICKET-SCREENS-TC-0092:Qi2HfHpe",
        "TICKET-SCREENS-TC-0095:xgmBUwyi",
      ],
    },
  },
  async () => {
    const server = createServer(
      [discussion("one", "Rollback")],
      Array.from({ length: 20 }, () => "Earlier"),
    );

    const release = server.hold();
    open(server);
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await userEvent.click(button("Write a comment"));
    await write("Add a comment", "Only once");
    clickTwice(button("Comment").element() as HTMLElement);
    await userEvent.click(button("Back to discussions"));
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(button("Sending…")).toBeDisabled();

    release();
    await expect.element(page.getByRole("button", { name: "Page 1" })).toHaveAttribute("aria-current", "page");
    await expect.element(comments.first()).toMatchTextContent("Only once");
    await expect.element(button("Write a comment")).toBeVisible();
    expect(server.sdk.ticketDiscussions.addComment).toHaveBeenCalledOnce();
  },
);

test(
  "an answer that arrives behind an open question leaves the focus in the question",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0104:wzzXZeSq", "TICKET-SCREENS-TC-0105:X2M949za"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")]);
    let release = server.hold();
    open(server);

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await userEvent.click(button("Write a comment"));
    await write("Add a comment", "Done");
    await userEvent.click(button("Comment"));
    await userEvent.click(button("Leave"));
    await expect.element(button("Stay")).toHaveFocus();
    release();
    // An open question hides the page from assistive technology, so its content is found by text only.
    await expect.element(page.getByText("1 comment")).toBeInTheDocument();
    await expect.element(button("Stay")).toHaveFocus();
    await userEvent.click(button("Stay"));

    await userEvent.click(button("Back to discussions"));
    await userEvent.click(button("New discussion"));
    await userEvent.fill(page.getByLabelText("Title"), "Root cause");
    await write("Description", "Seen twice");
    release = server.hold();
    await userEvent.click(button("Create discussion"));
    await userEvent.click(button("Leave"));
    await expect.element(button("Stay")).toHaveFocus();
    release();
    await expect.element(page.getByText(/^Jane Miller started this discussion/)).toBeInTheDocument();
    await expect.element(button("Stay")).toHaveFocus();
  },
);

test(
  "a refusal is explained to a user who left while the comment was sent",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0094:9IuZf5aK"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")]);
    const release = server.hold();
    server.fail("addComment", 403);
    open(server);

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await userEvent.click(button("Write a comment"));
    await write("Add a comment", "Refused");
    await userEvent.click(button("Comment"));
    await userEvent.click(button("Back to discussions"));
    release();
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));

    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to add comment");
    await expect.element(page.getByText("Refused")).toBeVisible();
    await userEvent.click(button("Cancel"));
    await userEvent.click(button("Discard"));
    await userEvent.click(button("Write a comment"));
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

test(
  "too long texts name the field and the limit before they are sent",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0099:vIcnyR_8", "TICKET-SCREENS-TC-0106:oluyyiyl"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")]);
    open(server);

    await userEvent.click(button("New discussion"));
    await userEvent.fill(page.getByLabelText("Title"), "a".repeat(201));
    await write("Description", "Text");
    await userEvent.click(button("Create discussion"));

    await expect
      .element(page.getByRole("alert"))
      .toMatchTextContent("Title can have at most 200 characters. It has 201.");

    expect(server.sdk.ticketDiscussions.create).not.toHaveBeenCalled();

    await userEvent.click(button("Cancel"));
    await userEvent.click(button("Discard"));
    await expect.element(page.getByRole("heading", { name: "Discussions" })).toHaveFocus();

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await userEvent.click(button("Write a comment"));
    await write("Add a comment", "a".repeat(10_001));
    await userEvent.click(button("Comment"));

    await expect
      .element(page.getByRole("alert"))
      .toMatchTextContent("Comment can have at most 10,000 characters. It has 10,001.");

    expect(server.sdk.ticketDiscussions.addComment).not.toHaveBeenCalled();
  },
);

test(
  "the next page of discussions is reached without losing focus",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0101:UizRY4Uo"] },
  },
  async () => {
    open(createServer(Array.from({ length: 21 }, (_, index) => discussion(`d${index}`, `Topic ${index + 1}.`))));

    await expect.element(page.getByRole("button", { name: /^Topic 20\./ })).toBeVisible();
    await expect.element(page.getByRole("button", { name: /^Topic 21\./ })).not.toBeInTheDocument();
    await userEvent.click(button("Page 2"));
    await expect.element(page.getByRole("button", { name: /^Topic 21\./ })).toBeVisible();
    await expect.element(button("Page 2")).toHaveFocus();
  },
);

test(
  "a failed load offers a retry, and a refused one says that there is no access",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0102:EzJzu1rU", "TICKET-SCREENS-TC-0103:xVGiaJ2z"] },
  },
  async () => {
    const server = createServer([{ ...discussion("one", "Rollback"), author: { id: "erased" } }]);
    server.fail("list", 500);
    open(server);

    await expect.element(page.getByRole("alert")).toBeVisible();
    server.recover();
    await userEvent.click(button("Try again"));
    await expect.element(page.getByRole("button", { name: /Rollback/ })).toMatchTextContent("Unknown user");

    cleanup();
    server.fail("list", 404);
    open(server);
    await expect.element(page.getByText("You cannot view the discussions of this ticket.")).toBeVisible();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();

    cleanup();
    server.recover();
    server.fail("listComments", 403);
    open(server);
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(page.getByText("You cannot view the discussions of this ticket.")).toBeVisible();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

const sortBy = page.getByRole("combobox", { name: "Sort by" });

async function sortByOption(name: string) {
  await userEvent.click(sortBy);
  await userEvent.click(page.getByRole("option", { name }));
}

test(
  "a temporary order reorders all pages, saves nothing and ends with the discussion",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["TICKET-SCREENS-TC-0165:XluTQmlA"] },
  },
  async () => {
    const server = createServer(
      [discussion("one", "Rollback")],
      Array.from({ length: 21 }, (_, index) => `Comment ${index + 1}.`),
    );

    open(server);
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(comments.first()).toMatchTextContent("Comment 21.");

    await sortByOption("Oldest first");
    await expect.element(comments.first()).toMatchTextContent("Comment 1.");

    await userEvent.click(button("Back to discussions"));
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(comments.first()).toMatchTextContent("Comment 21.");
    expect(server.sdk.accountSettings.change).not.toHaveBeenCalled();
  },
);

test(
  "an archived organization shows its comments without offering a change",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0010", "WORKSPACE-FR-0004"], testcase: ["WORKSPACE-TC-0161:G88fkhNN"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")], ["Deleted", "Kept"]);
    // The answer is older than the archiving, so it still names what the reader could do.
    await server.sdk.ticketDiscussions.deleteComment({ commentId: "c0" });
    open(server, true);

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(comments.first()).toMatchTextContent("Kept");
    expect(comments.elements()).toHaveLength(2);

    for (const name of ["Edit", "Delete", "Restore", "Write a comment"]) {
      await expect.element(button(name, { exact: false })).not.toBeInTheDocument();
    }
  },
);

test(
  "an edited comment is marked and shows what changed",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["TICKET-UI-0007"], testcase: ["TICKET-SCREENS-TC-0155:Kr0nzjUb"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")], ["The first text"]);
    open(server);
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));

    await userEvent.click(button("Edit"));
    await write("Edit comment", "The second text");
    server.fail("editComment", 409);
    await userEvent.click(button("Save"));
    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to save the comment");
    await expect.element(page.getByRole("textbox", { name: "Edit comment" })).toHaveTextContent("The second text");

    server.recover();
    await userEvent.click(button("Save"));
    await expect.element(comments.first()).toMatchTextContent("The second text");
    await userEvent.click(page.getByRole("button", { name: /^Edited .* Show revision history$/ }));

    const history = page.getByRole("dialog", { name: "Revision history" });
    await expect.element(history).toMatchTextContent("Revision 2");
    await expect.element(history).toMatchTextContent("Original");
    await expect.element(history).toMatchTextContent("The first text");
  },
);

test(
  "a comment is deleted once confirmed, and restored",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["TICKET-UI-0007"], testcase: ["TICKET-SCREENS-TC-0158:1V9njdHC"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")], ["Secret text"]);
    open(server);
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));

    await userEvent.click(button("Delete"));
    await userEvent.click(button("Cancel"));
    expect(server.sdk.ticketDiscussions.deleteComment).not.toHaveBeenCalled();

    await userEvent.click(button("Delete"));
    await userEvent.click(button("Delete comment"));
    await expect.element(comments.first()).toMatchTextContent("This comment was deleted.");
    await expect.element(page.getByText("Secret text", { exact: false })).not.toBeInTheDocument();

    await userEvent.click(button("Restore"));
    await expect.element(comments.first()).toMatchTextContent("Secret text");
  },
);

test(
  "an edit of a comment deleted meanwhile is kept and explained",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["TICKET-UI-0007"], testcase: ["TICKET-SCREENS-TC-0168:IfE02HT2"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")], ["The first text"]);
    open(server);
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));

    await userEvent.click(button("Edit"));
    await write("Edit comment", "My rewrite");
    await server.sdk.ticketDiscussions.deleteComment({ commentId: "c0" });
    server.fail("editComment", 409);
    await userEvent.click(button("Save"));

    await expect.element(page.getByRole("alert")).toMatchTextContent("My rewrite");
    await userEvent.click(button("Discard my changes"));
    await expect.element(page.getByText("My rewrite", { exact: false })).not.toBeInTheDocument();
  },
);

const commentControl = (name: string | RegExp) =>
  page.getByRole("button", typeof name === "string" ? { name } : { name });

test.each([
  { part: "tickets.detail.actions.comment", control: "Write a comment" },
  { part: "tickets.detail.actions.edit-comment", control: "Edit" },
  { part: "tickets.detail.actions.delete-comment", control: "Delete" },
  { part: "tickets.detail.actions.restore-comment", control: "Restore" },
  { part: "tickets.detail.comment-revisions", control: /^Edited .* Show revision history$/ },
])(
  "$part hides its control and no other",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["AUTHORIZATION-FR-0022"] },
  },
  async ({ part, control }) => {
    const server = createServer([discussion("one", "Rollback")], ["Deleted", "Kept"]);
    await server.sdk.ticketDiscussions.deleteComment({ commentId: "c0" });
    await server.sdk.ticketDiscussions.editComment({ commentId: "c1", body: "Kept, then changed" });
    open(server, false, [part]);
    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(comments.first()).toMatchTextContent("Kept, then changed");

    const controls = ["Write a comment", "Edit", "Delete", "Restore", /^Edited .* Show revision history$/];
    for (const name of controls) {
      const assertion = expect.element(commentControl(name));
      await (String(name) === String(control) ? assertion.not.toBeInTheDocument() : assertion.toBeVisible());
    }
  },
);

test(
  "an open comment editor closes when writing or editing comments is hidden",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["AUTHORIZATION-BR-0039"], testcase: ["ACCESS-TC-0222:OFUmIy9n"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")], ["The first text"]);

    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={server.sdk as never}>
            <DialogScope>
              <Revocable revoked={[ticketParts.addComment.id, ticketParts.editComment.id]}>
                <Activity />
              </Revocable>
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await userEvent.click(button("Write a comment"));
    await userEvent.click(button("Edit"));
    await expect.element(button("Save")).toBeVisible();
    await expect.element(button("Comment")).toBeVisible();

    await userEvent.click(button("Revoke"));

    await expect.element(button("Save", { exact: false })).not.toBeInTheDocument();
    await expect.element(button("Comment", { exact: false })).not.toBeInTheDocument();
    await expect.element(button("Write a comment", { exact: false })).not.toBeInTheDocument();
    await expect.element(button("Edit", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByText("The first text")).toBeVisible();
  },
);

const changes = [
  { part: ticketParts.createDiscussion.id, control: "New discussion", inList: true },
  { part: ticketParts.addComment.id, control: "Write a comment" },
  { part: ticketParts.editComment.id, control: "Edit" },
  { part: ticketParts.deleteComment.id, control: "Delete" },
  { part: ticketParts.restoreComment.id, control: "Restore" },
];

test(
  "a change to a discussion is offered only for the allowed action, and each action offers exactly its own",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["AUTHORIZATION-BR-0039"], testcase: ["ACCESS-TC-0204:y_QJUgA2"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")], ["Mine", "Gone"]);
    server.texts[1]!.deleted = true;

    for (const allowed of [undefined, ...changes]) {
      const denied = changes.filter((change) => change !== allowed).map((change) => change.part);
      open(server, false, denied);
      await expect.element(page.getByRole("button", { name: /Rollback/ })).toBeVisible();
      for (const { control } of changes.filter((change) => change.inList)) {
        expect(button(control, { exact: false }).query() !== null, control).toBe(control === allowed?.control);
      }

      await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
      await expect.element(page.getByText("Mine")).toBeVisible();
      for (const { control } of changes.filter((change) => !change.inList)) {
        expect(button(control, { exact: false }).query() !== null, control).toBe(control === allowed?.control);
      }
      cleanup();
    }
  },
);

test(
  "a UI Allow of editing and deleting offers neither for another person's comment",
  {
    tags: [
      Features.Access,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["AUTHORIZATION-BR-0040"], testcase: ["ACCESS-TC-0206:Uf5zl_Tv"] },
  },
  async () => {
    const server = createServer([discussion("one", "Rollback")], ["Theirs"]);
    server.texts[0]!.others = true;
    open(server);

    await userEvent.click(page.getByRole("button", { name: /Rollback/ }));
    await expect.element(page.getByText("Theirs")).toBeVisible();
    await expect.element(button("Write a comment")).toBeVisible();
    await expect.element(button("Edit", { exact: false })).not.toBeInTheDocument();
    await expect.element(button("Delete", { exact: false })).not.toBeInTheDocument();
  },
);
