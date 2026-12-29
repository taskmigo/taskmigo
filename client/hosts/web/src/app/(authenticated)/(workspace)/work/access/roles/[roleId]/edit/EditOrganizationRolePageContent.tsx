"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { EditAccessResource } from "#/features/identity/access-resource/EditAccessResource.tsx";
import { routes } from "#/routes.ts";

export function EditOrganizationRolePageContent({ id }: { id: string }) {
  return (
    <EditAccessResource
      kind="roles"
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle
          parents={[{ page: "organizationRoles", href: routes.organizationRoles }]}
          page="role"
          title={title}
          loading={loading}
        />
      )}
    />
  );
}
