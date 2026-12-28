import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { routes } from "#/routes.ts";

export default function NewOrganizationRolePage() {
  return (
    <>
      <PageTitle parents={[{ page: "organizationRoles", href: routes.organizationRoles }]} page="addRole" />
      <CreateAccessResource kind="roles" />
    </>
  );
}
