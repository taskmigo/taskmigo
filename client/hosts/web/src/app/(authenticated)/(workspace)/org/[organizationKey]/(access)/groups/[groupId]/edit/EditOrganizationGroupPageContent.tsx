"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { EditAccessResource } from "#/features/identity/access-resource/EditAccessResource.tsx";
import { routes } from "#/routes.ts";

export function EditOrganizationGroupPageContent({ id }: { id: string }) {
  return (
    <EditAccessResource
      kind="groups"
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle
          parents={[{ page: "organizationGroups", href: routes.organizationGroups }]}
          page="group"
          title={title}
          loading={loading}
        />
      )}
    />
  );
}
