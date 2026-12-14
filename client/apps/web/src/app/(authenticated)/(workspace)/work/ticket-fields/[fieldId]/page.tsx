import { TicketFieldManagementDetails } from "#/features/ticketing/ticket-fields/TicketFieldsManagement.tsx";

export default async function TicketFieldPage({ params }: { params: Promise<{ fieldId: string }> }) {
  const { fieldId } = await params;

  return <TicketFieldManagementDetails id={fieldId} />;
}
