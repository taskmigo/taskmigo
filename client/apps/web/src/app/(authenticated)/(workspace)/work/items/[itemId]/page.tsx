import { WorkItemDetail } from "@/features/workspace/work-item-detail";

export default async function WorkItemPage({ params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await params;
  return <WorkItemDetail id={itemId} />;
}
