import { ResourceList } from "@/features/workspace/resource-list";

export default async function TemplateHistoryPage({ params }: { params: Promise<{ typeId: string }> }) {
  const { typeId } = await params;
  return (
    <ResourceList
      definition={{
        title: "Templates",
        description: "Template versions for the selected work item type.",
        endpoint: "ticket-types/" + encodeURIComponent(typeId) + "/templates",
        columns: [
          { key: "version", label: "Version" },
          { key: "status", label: "Status" },
          { key: "activatedAt", label: "Activated" },
        ],
      }}
    />
  );
}
