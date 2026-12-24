import type { ReactNode } from "react";

const card = "min-w-0 rounded-lg border bg-card p-4 text-card-foreground sm:p-5";

/** A part of a workspace. The label names it for assistive technology. */
interface WorkspacePart {
  label: string;
  content: ReactNode;
}

/** Fields that stand below each other in the narrow panel, and next to each other where there is room. */
export function propertyGrid(beside: boolean) {
  return beside ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-1" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";
}

/** The main area with a narrower panel beside it, which stays in view. Narrow screens show the panel first. */
export function Workspace({
  main,
  aside,
  below,
}: {
  /** Without a main area the panel takes the whole width. A bare one brings its own frame. */
  main?: (WorkspacePart & { bare?: boolean }) | undefined;
  aside: WorkspacePart & { title: string };
  below?: WorkspacePart | undefined;
}) {
  return (
    <div className={main ? "grid gap-6 xl:grid-cols-3" : "space-y-6"}>
      <section
        aria-label={aside.label}
        className={
          main
            ? card +
              " xl:sticky xl:top-20 xl:col-start-3 xl:row-start-1 xl:max-h-[calc(100dvh-6.5rem)] xl:self-start xl:overflow-y-auto"
            : card
        }
      >
        <h2 className="mb-4 font-semibold">{aside.title}</h2>
        {aside.content}
      </section>
      {main && (
        <section
          aria-label={main.label}
          className={(main.bare ? "min-w-0" : card) + " xl:col-span-2 xl:col-start-1 xl:row-start-1"}
        >
          {main.content}
        </section>
      )}
      {below && (
        <section
          aria-label={below.label}
          className={card + " xl:col-span-2 xl:col-start-1" + (main ? " xl:row-start-2" : "")}
        >
          {below.content}
        </section>
      )}
    </div>
  );
}
