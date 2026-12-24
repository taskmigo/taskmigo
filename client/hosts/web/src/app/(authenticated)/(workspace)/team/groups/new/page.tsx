import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreateAccessResource } from "#/features/identity/access-resource/CreateAccessResource.tsx";
import { routes } from "#/routes.ts";

export default function NewGroupPage() {
  return (
    <>
      <PageTitle parents={[{ page: "groups", href: routes.groups }]} page="addGroup" />
      <CreateAccessResource kind="groups" />
    </>
  );
}
