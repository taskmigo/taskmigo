import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { routes } from "#/routes.ts";

export default function NewRolePage() {
  return (
    <>
      <PageTitle parents={[{ page: "roles", href: routes.roles }]} page="addRole" />
      <CreateAccessResource kind="roles" />
    </>
  );
}
