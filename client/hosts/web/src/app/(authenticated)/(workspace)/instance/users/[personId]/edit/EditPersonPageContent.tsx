"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { EditPerson } from "#/features/identity/EditPerson.tsx";
import { routes } from "#/routes.ts";

export function EditPersonPageContent({ id }: { id: string }) {
  return (
    <EditPerson
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle parents={[{ page: "people", href: routes.people }]} page="person" title={title} loading={loading} />
      )}
    />
  );
}
