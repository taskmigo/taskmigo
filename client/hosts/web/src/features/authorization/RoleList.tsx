import { ResourceList } from "#/internal/shared/resources/ResourceList.tsx";

export function RoleList() {
  return (
    <ResourceList
      definition={{
        title: "Roles",
        description: "Access roles in this workspace.",
        endpoint: "roles",
        paginated: true,
        columns: [
          { key: "displayName", label: "Name" },
          { key: "code", label: "Code" },
          { key: "description", label: "Description" },
        ],
      }}
    />
  );
}
