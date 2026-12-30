import { fireEvent } from "@testing-library/react";
import { vi } from "vitest";

interface ListInput {
  page: number;
  pageSize: number;
  search?: string;
  /** People are searched with an expression instead. */
  expression?: string;
}

/// The text that a request searches.
export function termOf({ search, expression }: ListInput) {
  return (
    search ?? (JSON.parse(/contains\(object\.username, (".*?[^\\]")\)/.exec(expression ?? "")?.[1] ?? '""') as string)
  );
}

/// A paged collection that is searched by text and that a test can slow down or break. It does not notice that a
/// request was aborted unless `noticesAborts` is set, so that a late answer really arrives.
export function searchServer<T extends object>(items: readonly T[], textOf: (item: T) => string) {
  let gate: PromiseWithResolvers<boolean> | undefined;

  const list = vi.fn(async (input: ListInput, { signal }: { signal?: AbortSignal } = {}) => {
    const answered = gate?.promise ?? !server.failing;
    const aborted = Promise.withResolvers<never>();
    if (server.noticesAborts) {
      signal?.addEventListener("abort", () => aborted.reject(signal.reason));
    }
    if (!(await Promise.race([answered, aborted.promise]))) {
      return { ok: false, status: 500 };
    }

    const term = termOf(input);
    const found = server.items.filter((item) => textOf(item).includes(term));
    const start = (input.page - 1) * input.pageSize;

    const offset = {
      currentPage: input.page,
      pageSize: input.pageSize,
      totalItems: found.length,
      totalPages: Math.ceil(found.length / input.pageSize),
    };

    return {
      ok: true,
      value: { success: true, data: found.slice(start, start + input.pageSize), meta: { pagination: { offset } } },
    };
  });

  const server = {
    items,
    failing: false,
    noticesAborts: false,
    list,
    /// The text and page of every request since the last call of `list.mockClear()`.
    asked: () => list.mock.calls.map(([input]) => [termOf(input), input.page]),
    /// Keeps back the answers to the requests from now on, until `resume` or `answer`.
    hold() {
      const own = Promise.withResolvers<boolean>();
      gate = own;

      const resume = () => {
        gate = gate === own ? undefined : gate;
      };

      return {
        /// Answers new requests again, and still not the ones kept back.
        resume,
        answer(succeeds = true) {
          resume();
          own.resolve(succeeds);
        },
      };
    },
  };

  return server;
}

/// Types without a pause between the letters, however slow the machine is.
export function typeQuickly(field: Element, text: string) {
  for (let length = 1; length <= text.length; length++) {
    fireEvent.change(field, { target: { value: text.slice(0, length) } });
  }
}

/// Waits for the opening animation of a dialog, so that positions are final. WebKit can take seconds on a busy machine.
export async function animationsEnd() {
  await vi.waitFor(
    () => {
      if (document.getAnimations().length > 0) {
        throw new Error("Something still moves");
      }
    },
    { timeout: 10_000 },
  );
}
