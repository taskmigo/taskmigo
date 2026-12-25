import { countCharacters } from "@taskmigo/foundation/text";

export type DiscussionView = { kind: "list" } | { kind: "create" } | { kind: "detail"; discussionId: string };

/**
 * What the user is doing in the discussions of one Ticket. It lives as long as the page, so that an unsent text and the
 * answer to a sent one are still there after another view or editing the Ticket replaced the forms.
 */
export interface DiscussionState {
  view: DiscussionView;
  listPage: number;
  commentPage: number;
  title: string;
  description: string;
  /** Unsent comment by the ID of its discussion; missing while none is being written. */
  comments: Readonly<Record<string, string | undefined>>;
  /** Why the text of a new discussion ("create") or of a comment (by its discussion) was not sent. */
  failures: Readonly<Record<string, string | undefined>>;
}

/** Changes the current state, because an answer can arrive after the user has typed something else. */
export type ChangeDiscussions = (change: (current: DiscussionState) => DiscussionState) => void;

export const initialDiscussions: DiscussionState = {
  view: { kind: "list" },
  listPage: 1,
  commentPage: 1,
  title: "",
  description: "",
  comments: {},
  failures: {},
};

export const maxTitleLength = 200;
export const maxTextLength = 10_000;

export function hasDrafts({ title, description, comments }: DiscussionState) {
  return [title, description, ...Object.values(comments)].some((text) => text?.trim());
}

export function withComment(state: DiscussionState, discussionId: string, text?: string): DiscussionState {
  return { ...state, comments: { ...state.comments, [discussionId]: text } };
}

export function withFailure(state: DiscussionState, form: string, failure?: string): DiscussionState {
  return { ...state, failures: { ...state.failures, [form]: failure } };
}

export type TextProblem = { kind: "blank" } | { kind: "long"; count: number; max: number };

/** Applies the limits that the server enforces, so that a rejected text is explained before it is sent. */
export function textProblem(text: string, max: number): TextProblem | undefined {
  if (text.trim() === "") {
    return { kind: "blank" };
  }
  const count = countCharacters(text);

  return count > max ? { kind: "long", count, max } : undefined;
}
