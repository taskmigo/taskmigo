import { ResourceList } from "@/features/workspace/resource-list";

export default async function TemplateHistoryPage({ params }: { params: Promise<{ ticketTypeId: string }> }) {
  const { ticketTypeId } = await params;
  return (
    <ResourceList
      definition={{
        title: "Templates",
        description: "Template versions for the selected ticket type.",
        endpoint: "ticket-types/" + encodeURIComponent(ticketTypeId) + "/templates",
        columns: [
          { key: "version", label: "Version" },
          { key: "status", label: "Status" },
          { key: "activatedAt", label: "Activated" },
        ],
      }}
    />
  );
}
