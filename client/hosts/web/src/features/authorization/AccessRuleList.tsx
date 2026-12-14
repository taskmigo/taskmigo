import { ResourceList } from "#/internal/shared/resources/ResourceList.tsx";

export function AccessRuleList() {
  return (
    <ResourceList
      definition={{
        title: "Access rules",
        description: "Authorization statements defined for this workspace.",
        endpoint: "statements",
        paginated: true,
        columns: [
          { key: "code", label: "Rule" },
          { key: "description", label: "Description" },
          { key: "effect", label: "Effect", presentation: "badge" },
          { key: "scope", label: "Scope" },
        ],
      }}
    />
  );
}
