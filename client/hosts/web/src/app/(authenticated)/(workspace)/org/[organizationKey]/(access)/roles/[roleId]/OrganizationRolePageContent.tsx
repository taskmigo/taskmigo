"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessResourceDetail } from "#/features/identity/access-resource/AccessResourceDetail.tsx";
import { routes } from "#/routes.ts";

export function OrganizationRolePageContent({ id }: { id: string }) {
  return (
    <AccessResourceDetail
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
