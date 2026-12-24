import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessResourceList } from "#/features/identity/access-resource/AccessResourceList.tsx";

export default function RolesPage() {
  return (
    <>
      <PageTitle page="roles" />
      <AccessResourceList kind="roles" />
    </>
  );
}
