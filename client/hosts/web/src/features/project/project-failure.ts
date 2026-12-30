import type { Project } from "@taskmigo/protocol";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

export type ProjectAction = "create" | "rename" | "archive" | "restore";

const failures = new Map([
  [400, "rejected"],
  [422, "rejected"],
  [403, "forbidden"],
  [404, "missing"],
] as const);

/**
 * Why a change was not made. The server reports a conflict without its cause, so the current Projects tell it.
 *
 * @param changed the key of the Project that was to be created
 */
export function projectFailure(
  error: Error,
  action: ProjectAction,
  projects: readonly Project[] = [],
  changed?: { key: string },
) {
  if (!(error instanceof SdkRequestError)) {
    return "unconfirmed";
  }
  if (error.status !== 409) {
    return failures.get(error.status as 400) ?? "unconfirmed";
  }
  if (action === "create" && projects.some(({ key }) => key === changed?.key.trim().toLowerCase())) {
    return "keyTaken";
  }

  return "archived";
}
