import { TicketFieldManagementDetails } from "#/features/workspace/ticket-field-management.tsx";

export default async function TicketFieldPage({ params }: { params: Promise<{ fieldId: string }> }) {
  const { fieldId } = await params;

  return <TicketFieldManagementDetails id={fieldId} />;
}
