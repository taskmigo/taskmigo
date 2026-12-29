import type {
  PlaygroundAttribute,
  PlaygroundDraft,
  PlaygroundResult,
  PlaygroundStatement,
  ticketDetail,
} from "@taskmigo/protocol";
import type { z } from "zod";

export type Expected = "allowed" | "denied";

/** One case a draft is tested with. It lives only as long as the page. */
export interface DraftInput {
  id: string;
  name: string;
  source: string;
  expected: Expected | undefined;
}

/** A finished run of one input, with what it was run with, so that later edits can be told apart. */
export interface InputRun {
  source: string;
  draft: PlaygroundDraft | undefined;
  result: PlaygroundResult;
  statements: readonly PlaygroundStatement[];
}

export const maximumInputs = 50;

const json = (value: unknown) => JSON.stringify(value, undefined, 2);

export function starterSource(request: string) {
  return json({ user: "", request, object: {} }).replace("{}", "{\n    \n  }");
}

/** An input about a part of the user interface. */
export function partSource(resource: string) {
  return json({ user: "", resource });
}

/** The result to compare with the expected one. A draft that the server refused leaves nothing to compare. */
export function outcomeOf({ result, draft }: Pick<InputRun, "result" | "draft">): Expected | undefined {
  const decision = draft ? result.withDraft : result.current;

  return decision ? (decision.allowed ? "allowed" : "denied") : undefined;
}

export const isStale = (run: InputRun, source: string, draft?: PlaygroundDraft) =>
  run.source !== source || json(run.draft) !== json(draft);

type TicketDetail = z.infer<typeof ticketDetail>;

/** Writes a stored Ticket as an input, with `null` for what it has no value for, as an access condition sees it. */
export function ticketSource(
  { ticket }: TicketDetail,
  attributes: readonly PlaygroundAttribute[],
  { user, request, template }: { user: unknown; request: string; template: string | undefined },
) {
  const values: Record<string, unknown> = { ...ticket, ...ticket.customFields };

  const object = Object.fromEntries(
    attributes
      // oxlint-disable-next-line unicorn/no-null -- JSON has no undefined.
      .map(({ path }) => [path, values[path] ?? null] as const)
      .filter(([path, value]) => value !== null || attributes.some((entry) => entry.path === path && entry.nullable)),
  );

  return json({ user, request, ...(template && { template }), object });
}
