import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { routes } from "#/routes.ts";

export default function NewOrganizationGroupPage() {
  return (
    <>
      <PageTitle parents={[{ page: "organizationGroups", href: routes.organizationGroups }]} page="addGroup" />
      <CreateAccessResource kind="groups" />
    </>
  );
}
