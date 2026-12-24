import { GroupPageContent } from "./GroupPageContent";

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;

  return <GroupPageContent id={groupId} />;
}
