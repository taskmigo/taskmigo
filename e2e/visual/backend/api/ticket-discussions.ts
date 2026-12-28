import { http, HttpResponse } from "msw/http";

import type { UserInfo } from "../../../generated/models.js";

interface Author {
  id: string;
  displayName?: string;
}

interface Comment {
  id: string;
  author: Author;
  body: string;
  createdAt: string;
}

interface Discussion {
  id: string;
  title: string;
  description: string;
  author: Author;
  createdAt: string;
  comments: Comment[];
}

const discussedTicket = "00000000-0000-4000-8000-000000000300";
/** Later than every fixture, so that a new item has the latest activity. */
const sentAt = "2026-12-23T09:30:00Z";

const id = (number: number) => "00000000-0000-4000-8000-" + String(number).padStart(12, "0");

/** The parts of the shared fixtures that discussions use. */
interface Fixtures {
  people: UserInfo[];
  signedInUserId: string;
  pageOf: (data: object[], query: URLSearchParams) => object;
  success: (data: object) => object;
  scopeOf: (request: Request) => string | null;
}

function discussionsBy(author: (username: string) => Author): Discussion[] {
  const ada = author("ada.lovelace");
  const alan = author("alan.turing");
  const barbara = author("barbara.liskov");
  /** An account that no longer has a name to show. */
  const removed: Author = { id: id(699) };

  return [
    {
      id: id(901),
      title: "Which wording should the sign-in error use?",
      description: [
        "The current message only says **Error**. Two options:",
        "",
        "- Name the problem: *The username or password is incorrect.*",
        "- Name the next step: *Check your username and password, or reset your password.*",
        "",
        "Support prefers the second one.",
      ].join("\n"),
      author: ada,
      createdAt: "2026-12-20T08:15:00Z",
      comments: [
        {
          id: id(911),
          author: alan,
          body: "The second one. People who are locked out need to know what to do.",
          createdAt: "2026-12-20T09:02:00Z",
        },
        {
          id: id(912),
          author: barbara,
          body: 'Agreed. We already have the text in three languages:\n\n```json\n{ "signInFailed": "Check your username and password." }\n```',
          createdAt: "2026-12-21T14:40:00Z",
        },
        {
          id: id(913),
          author: removed,
          body: "It must not reveal whether the username exists.",
          createdAt: "2026-12-22T07:25:00Z",
        },
      ],
    },
    {
      id: id(902),
      title: "Steps to reproduce on Firefox",
      description: "Open the sign-in page and enter a wrong password.",
      author: barbara,
      createdAt: "2026-12-18T10:00:00Z",
      comments: [{ id: id(921), author: ada, body: "Reproduced on Firefox 140.", createdAt: "2026-12-19T11:30:00Z" }],
    },
    {
      id: id(903),
      title:
        "Should the message also appear when the account is suspended, retained or waiting for its first password change?",
      description: "These cases use other messages today.",
      author: alan,
      createdAt: "2026-12-17T16:45:00Z",
      comments: [],
    },
  ];
}

const lastActivityAt = ({ createdAt, comments }: Discussion) => comments.at(-1)?.createdAt ?? createdAt;

const summary = ({ comments, description: _, ...discussion }: Discussion) => ({
  ...discussion,
  lastActivityAt: lastActivityAt({ ...discussion, comments, description: "" }),
  commentCount: comments.length,
});

const detail = (discussion: Discussion) => ({ ...summary(discussion), description: discussion.description });
/** By the time of writing. */
const inOrder = <Item extends { createdAt: string }>(items: Item[], order: string) => {
  const oldestFirst = items.toSorted((left, right) => left.createdAt.localeCompare(right.createdAt));

  return order === "desc" ? oldestFirst.toReversed() : oldestFirst;
};

const missing = () => HttpResponse.json({ error: "Not found" }, { status: 404 });

/** Discussions of the historical Ticket; every scenario changes only its own copy. */
export function createDiscussionHandlers({ people, signedInUserId, pageOf, success, scopeOf }: Fixtures) {
  const author = (matches: (person: UserInfo) => boolean): Author => {
    const person = people.find((item) => matches(item));
    if (!person?.id || !person.username) {
      throw new Error("Unknown visual person");
    }

    return { id: person.id, displayName: person.displayName ?? person.username };
  };

  const viewer = author((person) => person.id === signedInUserId);
  const discussions = discussionsBy((username) => author((person) => person.username === username));
  const scoped = new Map<string, Discussion[]>();
  const stored = (request: Request) => scoped.get(scopeOf(request) ?? "") ?? discussions;

  const find = (request: Request, params: Record<string, unknown>) =>
    params["id"] === discussedTicket
      ? stored(request).find((discussion) => discussion.id === params["discussionId"])
      : undefined;

  const save = (request: Request, next: Discussion[]) => {
    const scope = scopeOf(request);
    if (!scope) {
      throw new Error("Visual scenario scope required for mutation");
    }
    scoped.set(scope, next);
  };

  return [
    http.get("/api/v0/tickets/:id/discussions", ({ params, request }) => {
      const listed = params["id"] === discussedTicket ? stored(request) : [];
      const query = new URL(request.url).searchParams;
      const ordered = inOrder(listed, query.get("order") ?? "desc");

      return HttpResponse.json(pageOf(ordered.map(summary), query));
    }),
    http.post("/api/v0/tickets/:id/discussions", async ({ request }) => {
      const input = (await request.json()) as Pick<Discussion, "title" | "description">;
      const created = { ...input, id: id(950), author: viewer, createdAt: sentAt, comments: [] };
      save(request, [...stored(request), created]);

      return HttpResponse.json(success({ id: created.id }), { status: 201 });
    }),
    http.get("/api/v0/tickets/:id/discussions/:discussionId", ({ params, request }) => {
      const discussion = find(request, params);

      return discussion ? HttpResponse.json(success(detail(discussion))) : missing();
    }),
    http.get("/api/v0/tickets/:id/discussions/:discussionId/comments", ({ params, request }) => {
      const discussion = find(request, params);

      if (!discussion) {
        return missing();
      }
      const query = new URL(request.url).searchParams;
      const comments = inOrder(discussion.comments, query.get("order") ?? "desc").map((comment) => {
        const own = comment.author.id === viewer.id;

        return { ...comment, version: 0, permissions: { edit: own, delete: own, restore: false } };
      });

      return HttpResponse.json(pageOf(comments, query));
    }),
    http.post("/api/v0/tickets/:id/discussions/:discussionId/comments", async ({ params, request }) => {
      const discussion = find(request, params);
      if (!discussion) {
        return missing();
      }
      const { body } = (await request.json()) as Pick<Comment, "body">;
      const comment = { id: id(960 + discussion.comments.length), author: viewer, body, createdAt: sentAt };

      save(
        request,
        stored(request).map((item) =>
          item.id === discussion.id ? { ...item, comments: [...item.comments, comment] } : item,
        ),
      );

      return HttpResponse.json(success({ id: comment.id }), { status: 201 });
    }),
  ];
}
