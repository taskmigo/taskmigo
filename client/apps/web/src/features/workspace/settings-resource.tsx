"use client";

import { ResourceList, resources } from "./resource-list";

export { ConfigurationView } from "./resource-list";

export function SettingsResource({ section }: { section: "types" | "fields" | "roles" | "access" | "audit" }) {
  return <ResourceList definition={resources[section]} />;
}
