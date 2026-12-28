import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessResourceList } from "#/features/identity/access-resource/AccessResourceList.tsx";

export default function OrganizationRolesPage() {
  return (
    <>
      <PageTitle page="organizationRoles" />
      <AccessResourceList kind="roles" />
    </>
  );
}
