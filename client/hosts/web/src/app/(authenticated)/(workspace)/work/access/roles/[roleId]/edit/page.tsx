import { EditOrganizationRolePageContent } from "./EditOrganizationRolePageContent.tsx";

export default async function EditOrganizationRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;

  return <EditOrganizationRolePageContent id={roleId} />;
}
