import { EditGroupPageContent } from "./EditGroupPageContent";

export default async function EditGroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;

  return <EditGroupPageContent id={groupId} />;
}
