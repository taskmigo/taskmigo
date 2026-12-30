"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { ProjectMemberPage } from "#/features/identity/project-members/ProjectMemberPage.tsx";
import { routes } from "#/routes.ts";

export function ProjectMemberPageContent({ id }: { id: string }) {
  return (
    <ProjectMemberPage
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle
          parents={[{ page: "projectMembers", href: routes.projectMembers }]}
          page="projectMember"
          title={title}
          loading={loading}
        />
      )}
    />
  );
}
