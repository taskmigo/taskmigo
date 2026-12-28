import { EditOrganizationGroupPageContent } from "./EditOrganizationGroupPageContent.tsx";

export default async function EditOrganizationGroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;

  return <EditOrganizationGroupPageContent id={groupId} />;
}
