import { ResourceList } from "#/features/workspace/resource-list.tsx";
import { TicketTypeAppearanceEditor } from "#/features/workspace/ticket-type-appearance-editor.tsx";

export default async function TemplateHistoryPage({ params }: { params: Promise<{ ticketTypeId: string }> }) {
  const { ticketTypeId } = await params;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Ticket type</h1>
      <TicketTypeAppearanceEditor id={ticketTypeId} />
      <ResourceList
        headingLevel="h2"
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
    </div>
  );
}
