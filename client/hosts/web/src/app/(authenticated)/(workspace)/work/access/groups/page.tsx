import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessResourceList } from "#/features/identity/access-resource/AccessResourceList.tsx";

export default function OrganizationGroupsPage() {
  return (
    <>
      <PageTitle page="organizationGroups" />
      <AccessResourceList kind="groups" />
    </>
  );
}
