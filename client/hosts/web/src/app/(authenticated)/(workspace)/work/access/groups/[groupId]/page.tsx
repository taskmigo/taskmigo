import { OrganizationGroupPageContent } from "./OrganizationGroupPageContent.tsx";

export default async function OrganizationGroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;

  return <OrganizationGroupPageContent id={groupId} />;
}
