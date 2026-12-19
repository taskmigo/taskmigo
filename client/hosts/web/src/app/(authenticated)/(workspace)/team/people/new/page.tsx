import { routes } from "#/routes.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { CreatePerson } from "#/features/identity/CreatePerson.tsx";

export default function NewPersonPage() {
  return (
    <>
      <PageTitle parents={[{ title: "People", href: routes.people }]}>Add person</PageTitle>
      <CreatePerson />
    </>
  );
}
