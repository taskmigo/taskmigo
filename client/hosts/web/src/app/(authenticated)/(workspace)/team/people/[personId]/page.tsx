import { PersonPageContent } from "./PersonPageContent";

export default async function PersonPage({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params;

  return <PersonPageContent id={personId} />;
}
