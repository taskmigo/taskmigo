/**
 * Where a protected part belongs: the pages about the Instance, about the selected Organization or about the selected
 * Project. `work` is what Organizations and Projects show alike.
 */
export type UIContext = "instance" | "organization" | "project" | "work";

export type UIResourceDeclaration<Id extends string> = {
  /** Stable name of the part, in lower-case parts joined by dots. Never used again for something else. */
  id: Id;
  /** What managers read when they pick the part. */
  label: string;
  context: UIContext;
  /** Earlier names of this part. A Deny of one of them still hides it. */
  replaces?: string[];
};

/**
 * Declares a protected part where there is no element to wrap, such as a page or a navigation entry.
 *
 * `scripts/ui-resources.mjs` reads the call from the source, so write every value as a literal.
 */
export function defineUIResource<const Id extends string>(declaration: UIResourceDeclaration<Id>) {
  return declaration;
}

/** Declares parts whose names are only known at run time: one for each custom Field of the Organization or Project. */
export function defineUIResourceFamily<const Id extends string>(
  declaration: UIResourceDeclaration<Id> & { context: "work" },
) {
  return declaration;
}
