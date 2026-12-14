import { ResourceList } from "#/internal/shared/resources/ResourceList.tsx";

export function PeopleList() {
  return (
    <ResourceList
      definition={{
        title: "People",
        description: "People in your workspace.",
        endpoint: "users",
        paginated: true,
        columns: [
          { key: "displayName", label: "Name" },
          { key: "username", label: "Username" },
          { key: "status", label: "Status", presentation: "badge" },
        ],
      }}
    />
  );
}
