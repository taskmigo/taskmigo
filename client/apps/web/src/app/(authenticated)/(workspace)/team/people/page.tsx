import { ResourceList } from "#/features/workspace/resource-list.tsx";

export default function PeoplePage() {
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
          { key: "status", label: "Status" },
        ],
      }}
    />
  );
}
