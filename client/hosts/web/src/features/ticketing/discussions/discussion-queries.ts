import {
  keepPreviousData,
  queryOptions,
  useIsMutating,
  useMutation,
  useQueryClient,
  type MutationKey,
} from "@tanstack/react-query";
import type { SortOrder } from "@taskmigo/protocol";
import type { useSDK } from "@taskmigo/sdk-react";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

type SDK = ReturnType<typeof useSDK>;

const pageSize = 20;

export const discussionKeys = {
  all: (ticketId: string) => ["tickets", ticketId, "discussions"] as const,
  one: (ticketId: string, discussionId: string) => [...discussionKeys.all(ticketId), discussionId] as const,
  create: (ticketId: string) => [...discussionKeys.all(ticketId), "create"] as const,
  addComment: (ticketId: string, discussionId: string) =>
    [...discussionKeys.one(ticketId, discussionId), "addComment"] as const,
};

/**
 * Sends one text at a time for its key. The key outlives the form, so a text that is still being sent cannot be sent
 * again after the user left the form and came back.
 */
export function useSendText<Input, Answer>(options: {
  mutationKey: MutationKey;
  mutationFn: (input: Input) => Promise<Answer>;
  onSuccess: (answer: Answer) => void;
  onError: (error: unknown) => void;
}) {
  const { mutationKey } = options;
  const queries = useQueryClient();
  const saving = useIsMutating({ mutationKey }) > 0;
  // Without a connection it fails at once and keeps the text, instead of being sent some time later.
  const { mutate } = useMutation({ ...options, networkMode: "always" });

  const send = (input: Input) => {
    // `saving` is a render late, which a double click overtakes.
    if (queries.isMutating({ mutationKey }) === 0) {
      mutate(input);
    }
  };

  return { saving, send };
}

export function discussionListQuery(sdk: SDK, ticketId: string, page: number, order: SortOrder) {
  return queryOptions({
    queryKey: [...discussionKeys.all(ticketId), "list", order, page],
    gcTime: 0,
    retry: false,
    // The page controls, and the focus on them, stay while another page loads.
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.ticketDiscussions.list({ ticketId, page, pageSize, order }, { signal })),
  });
}

export function discussionQuery(sdk: SDK, ticketId: string, discussionId: string) {
  return queryOptions({
    queryKey: discussionKeys.one(ticketId, discussionId),
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.ticketDiscussions.get({ ticketId, discussionId }, { signal })),
  });
}

export function commentListQuery(sdk: SDK, ticketId: string, discussionId: string, page: number, order: SortOrder) {
  return queryOptions({
    queryKey: [...discussionKeys.one(ticketId, discussionId), "comments", order, page],
    gcTime: 0,
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.ticketDiscussions.listComments({ ticketId, discussionId, page, pageSize, order }, { signal }),
      ),
  });
}

export function revisionsQuery(sdk: SDK, ticketId: string, discussionId: string, commentId: string) {
  return queryOptions({
    queryKey: [...discussionKeys.one(ticketId, discussionId), "revisions", commentId],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.ticketDiscussions.listRevisions({ ticketId, discussionId, commentId }, { signal })),
  });
}

/** The page that holds the newest comment: the last one when the oldest come first. */
export function newestCommentPage(commentCount: number, order: SortOrder) {
  return order === "desc" ? 1 : Math.max(1, Math.ceil(commentCount / pageSize));
}

/** A forbidden and an unknown target look the same to the user. */
export function isDenied(error: unknown) {
  return error instanceof SdkRequestError && (error.status === 403 || error.status === 404);
}
