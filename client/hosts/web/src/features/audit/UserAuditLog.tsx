import { ResourceList } from "#/internal/shared/resources/ResourceList.tsx";

export function UserAuditLog() {
  return (
    <ResourceList
      definition={{
        title: "Audit history",
        description: "Review changes to user identities.",
        endpoint: "audit/user/logs",
        paginated: true,
        columns: [
          { key: "occurredAt", label: "When" },
          { key: "entityId", label: "User" },
          { key: "operation", label: "Action" },
        ],
      }}
    />
  );
}
