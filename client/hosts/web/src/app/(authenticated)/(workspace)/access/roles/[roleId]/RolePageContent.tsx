"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { AccessResourceDetail } from "#/features/identity/access-resource/AccessResourceDetail.tsx";
import { routes } from "#/routes.ts";

export function RolePageContent({ id }: { id: string }) {
  return (
    <AccessResourceDetail
      kind="roles"
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle parents={[{ page: "roles", href: routes.roles }]} page="role" title={title} loading={loading} />
      )}
    />
  );
}
