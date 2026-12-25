import { useTranslations } from "next-intl";
import type { TextProblem } from "./discussion-state";

/** Explains in the viewer's language why a text cannot be sent. */
export function useProblemText() {
  const t = useTranslations("tickets.discussions.problem");

  return (field: string, problem: TextProblem | undefined) => {
    if (!problem) {
      return;
    }

    return problem.kind === "blank"
      ? t("blank", { field })
      : t("long", { field, count: problem.count, max: problem.max });
  };
}
