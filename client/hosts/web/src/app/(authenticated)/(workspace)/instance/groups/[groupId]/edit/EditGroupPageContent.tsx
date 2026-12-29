"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { EditAccessResource } from "#/features/identity/access-resource/EditAccessResource.tsx";
import { routes } from "#/routes.ts";

export function EditGroupPageContent({ id }: { id: string }) {
  return (
    <EditAccessResource
      kind="groups"
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle parents={[{ page: "groups", href: routes.groups }]} page="group" title={title} loading={loading} />
      )}
    />
  );
}
