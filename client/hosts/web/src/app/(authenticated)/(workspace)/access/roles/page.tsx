import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { RoleList } from "#/features/authorization/RoleList.tsx";

export default function RolesPage() {
  return (
    <>
      <PageTitle>Roles</PageTitle>
      <RoleList />
    </>
  );
}
