import { ResourceList } from "#/internal/shared/resources/ResourceList.tsx";

export function GroupList() {
  return (
    <ResourceList
      definition={{
        title: "Groups",
        description: "How people are organized.",
        endpoint: "groups",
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
