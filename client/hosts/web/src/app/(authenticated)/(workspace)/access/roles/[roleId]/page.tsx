import { RolePageContent } from "./RolePageContent";

export default async function RolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;

  return <RolePageContent id={roleId} />;
}
