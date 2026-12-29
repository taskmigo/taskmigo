"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessResourceDetail } from "#/features/identity/access-resource/AccessResourceDetail.tsx";
import { routes } from "#/routes.ts";

export function OrganizationGroupPageContent({ id }: { id: string }) {
  return (
    <AccessResourceDetail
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
