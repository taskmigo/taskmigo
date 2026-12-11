import { ResourceList } from "#/features/workspace/resource-list.tsx";

export default function GroupsPage() {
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
