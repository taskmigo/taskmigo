import { EditRolePageContent } from "./EditRolePageContent";

export default async function EditRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;

  return <EditRolePageContent id={roleId} />;
}
