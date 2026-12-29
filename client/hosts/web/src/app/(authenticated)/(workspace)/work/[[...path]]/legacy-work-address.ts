import { defaultOrganizationId, type Organization } from "@taskmigo/protocol";
import { defaultOrganizationKey, workPath } from "#/internal/runtime/organization/work-organization.ts";

/** A key that no Organization has, since keys hold no underscore, so it reads as any other unknown one. */
const unknownKey = "_";

const renamed = [
  [/^\/work\/access\/people(?=\/|$)/, "/org/members"],
  [/^\/work\/access\/rules(?=\/|$)/, "/org/access-rules"],
  [/^\/work(?:\/access)?(?=\/|$)/, "/org"],
] as const;

/**
 * The current address of a former one, which named its Organization by identity in the query. Undefined until the
 * Organizations that the User can open are known, when one of them has to be named.
 */
export function legacyWorkAddress(pathname: string, search: string, available?: readonly Organization[]) {
  const query = new URLSearchParams(search);
  const ids = query.getAll("organization").map((value) => value.toLowerCase());
  query.delete("organization");

  let key = defaultOrganizationKey;
  if (ids.length > 0 && !(ids.length === 1 && ids[0] === defaultOrganizationId)) {
    if (!available) {
      return;
    }
    key = (ids.length === 1 && available.find(({ id }) => id === ids[0])?.key.toLowerCase()) || unknownKey;
  }

  const [pattern, replacement] = renamed.find(([former]) => former.test(pathname)) ?? renamed[2];
  const route = pathname.replace(pattern, replacement);
  const address = workPath(route === "/org" ? "/org/tickets" : route, key);

  return query.size > 0 ? `${address}?${query}` : address;
}
