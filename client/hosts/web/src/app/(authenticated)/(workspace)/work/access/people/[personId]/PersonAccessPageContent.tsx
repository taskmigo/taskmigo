"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { PersonAccess } from "#/features/identity/organization-access/PersonAccess.tsx";
import { routes } from "#/routes.ts";

export function PersonAccessPageContent({ id, userId }: { id: string; userId: string | undefined }) {
  return (
    <PersonAccess
      id={id}
      userId={userId}
      renderTitle={({ title, loading }) => (
        <PageTitle
          parents={[{ page: "organizationPeople", href: routes.organizationPeople }]}
          page="person"
          title={title}
          loading={loading}
        />
      )}
    />
  );
}
