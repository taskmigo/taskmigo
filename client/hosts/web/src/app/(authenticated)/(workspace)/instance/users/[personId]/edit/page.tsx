import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { EditPersonPageContent } from "./EditPersonPageContent";

export default async function EditPersonPage({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params;

  return (
    <UIPageGuard id={pageResources.people.id}>
      <UIPageGuard id={pageActions.editPerson.id}>
        <EditPersonPageContent id={personId} />
      </UIPageGuard>
    </UIPageGuard>
  );
}
