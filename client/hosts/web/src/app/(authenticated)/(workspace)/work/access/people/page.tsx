import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { PeopleWithAccessPageContent } from "./PeopleWithAccessPageContent.tsx";

export default function PeopleWithAccessPage() {
  return (
    <>
      <PageTitle page="organizationPeople" />
      <PeopleWithAccessPageContent />
    </>
  );
}
