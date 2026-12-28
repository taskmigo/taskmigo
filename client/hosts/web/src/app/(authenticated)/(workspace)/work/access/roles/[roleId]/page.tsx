import { OrganizationRolePageContent } from "./OrganizationRolePageContent.tsx";

export default async function OrganizationRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;

  return <OrganizationRolePageContent id={roleId} />;
}
