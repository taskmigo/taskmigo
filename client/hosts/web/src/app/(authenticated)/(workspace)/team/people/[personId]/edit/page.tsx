import { EditPersonPageContent } from "./EditPersonPageContent";

export default async function EditPersonPage({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params;

  return <EditPersonPageContent id={personId} />;
}
