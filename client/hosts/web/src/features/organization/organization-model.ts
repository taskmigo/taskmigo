import type { Organization } from "@taskmigo/protocol";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

/** A root is level one. The server owns this limit and checks it again. */
const maxLevels = 5;
const maxKeyLength = 100;

export interface OrganizationNode {
  organization: Organization;
  level: number;
  /** The names from the root to the Organization, which tell apart those with the same name. */
  path: string;
  /** The same for the Organization above; a root has none. */
  parent?: string | undefined;
}

const compare = (locale: string) => (left: Organization, right: Organization) =>
  left.name.localeCompare(right.name, locale) || left.key.localeCompare(right.key, "en");

/** Every Organization after its parent, with those of the same parent ordered by name. */
export function organizationTree(organizations: readonly Organization[], locale: string): OrganizationNode[] {
  const children = Map.groupBy(organizations, ({ parentId }) => parentId ?? undefined);

  const below = (parent?: OrganizationNode): OrganizationNode[] =>
    (children.get(parent?.organization.id) ?? []).toSorted(compare(locale)).flatMap((organization) => {
      const node = {
        organization,
        level: (parent?.level ?? 0) + 1,
        path: parent ? `${parent.path} / ${organization.name}` : organization.name,
        parent: parent?.path,
      };

      return [node, ...below(node)];
    });

  return below();
}

/** Lowercase text without accents, so that people find a name however they type it. */
function fold(text: string) {
  return text.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d");
}

export function matchesOrganization({ name, key }: Pick<Organization, "name" | "key">, search: string) {
  const wanted = fold(search.trim());

  return fold(name).includes(wanted) || key.includes(wanted);
}

/** Suggests a key for a name. It is empty when the name has no usable letter or digit. */
export function keyFromName(name: string) {
  return fold(name)
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, maxKeyLength)
    .replace(/-$/, "");
}

export function validKey(key: string) {
  const normalized = key.trim().toLowerCase();

  return normalized.length <= maxKeyLength && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized);
}

/**
 * The Organizations that can be the parent of the given one, or of a new one when it is missing: active ones, not itself
 * or one below it, and none that would lead to more levels than allowed.
 */
export function possibleParents(tree: readonly OrganizationNode[], moved?: Organization): OrganizationNode[] {
  const start = moved ? tree.findIndex(({ organization }) => organization.id === moved.id) : -1;
  const own = tree[start];
  const end = own ? tree.findIndex(({ level }, index) => index > start && level <= own.level) : -1;
  const subtree = own ? tree.slice(start, end === -1 ? undefined : end) : [];
  const height = own ? Math.max(...subtree.map(({ level }) => level)) - own.level + 1 : 1;
  const excluded = new Set(subtree.map(({ organization }) => organization.id));

  return tree.filter(
    ({ organization, level }) =>
      organization.status === "ACTIVE" && !excluded.has(organization.id) && level + height <= maxLevels,
  );
}

export type OrganizationAction = "create" | "rename" | "move" | "archive" | "restore";

const failures = new Map([
  [400, "rejected"],
  [422, "rejected"],
  [403, "forbidden"],
  [404, "missing"],
] as const);

/**
 * Why a change was not made. The server reports a conflict without its cause, so the current Organizations tell it.
 *
 * @param changed the Organization as it is now, or the key of the one that was to be created
 */
export function organizationFailure(
  error: Error,
  action: OrganizationAction,
  organizations: readonly Organization[],
  changed: { id: string } | { key: string },
) {
  if (!(error instanceof SdkRequestError)) {
    return "unconfirmed";
  }
  if (error.status !== 409) {
    return failures.get(error.status as 400) ?? "unconfirmed";
  }

  if (action === "create") {
    return "key" in changed && organizations.some(({ key }) => key === changed.key.trim().toLowerCase())
      ? "keyTaken"
      : "place";
  }
  if (action === "archive") {
    return "activeChild";
  }
  if (action === "restore") {
    return "archivedParent";
  }

  const current = "id" in changed && organizations.find(({ id }) => id === changed.id);

  return action === "rename" || (current && current.status === "ARCHIVED") ? "archived" : "place";
}
