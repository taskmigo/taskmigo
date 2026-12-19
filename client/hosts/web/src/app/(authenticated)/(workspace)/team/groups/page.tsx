import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { GroupList } from "#/features/identity/GroupList.tsx";

export default function GroupsPage() {
  return (
    <>
      <PageTitle>Groups</PageTitle>
      <GroupList />
    </>
  );
}
