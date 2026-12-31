import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { waitForTyping } from "#/internal/shared/wait-for-typing.ts";

type Answer<T> = { term: string; result: T };

/**
 * One page of a list that is searched while the user types. A new text waits for a pause in typing; clearing it, paging
 * and trying again do not. The answer to an earlier text or page is dropped.
 */
export function useSearchQuery<T>({
  queryKey,
  search,
  page,
  active = true,
  fixed = 0,
  read,
}: {
  queryKey: readonly unknown[];
  search: string;
  page: number;
  /** False once the results are no longer needed, such as in a dialog that is closing. A request is then aborted. */
  active?: boolean;
  /** How many leading parts of the key name what is searched. No results are shown for another value of them. */
  fixed?: number;
  read: (term: string, signal: AbortSignal) => Promise<T>;
}) {
  const term = search.trim();

  const query: UseQueryResult<Answer<T>> = useQuery({
    queryKey: [...queryKey, term, page],
    gcTime: 0,
    subscribed: active,
    placeholderData: (previous, earlier) =>
      queryKey.slice(0, fixed).every((part, index) => earlier?.queryKey[index] === part) ? previous : undefined,
    queryFn: async ({ signal }): Promise<Answer<T>> => {
      // #807: a request for every letter was sent, and all but the last were aborted.
      if (term && outdated) {
        await waitForTyping(signal);
      }

      return { term, result: await read(term, signal) };
    },
  });

  /** Whether the text is new: neither the data nor an error answers it. */
  const outdated = !query.isError && query.data?.term !== term;

  return {
    term,
    /** Until the answer arrives, that of the text or page before. */
    data: query.data?.result,
    outdated,
    searching: query.isPending || query.isPlaceholderData,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
