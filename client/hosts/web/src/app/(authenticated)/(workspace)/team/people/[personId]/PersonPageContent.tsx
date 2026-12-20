"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { PersonDetail } from "#/features/identity/PersonDetail.tsx";
import { routes } from "#/routes.ts";

export function PersonPageContent({ id }: { id: string }) {
  return (
    <PersonDetail
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle parents={[{ page: "people", href: routes.people }]} page="person" title={title} loading={loading} />
      )}
    />
  );
}
