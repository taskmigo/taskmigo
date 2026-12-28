import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { PersonAccessPageContent } from "./PersonAccessPageContent.tsx";

export default async function PersonAccessPage({ params }: { params: Promise<{ personId: string }> }) {
  const [{ personId }, { user }] = await Promise.all([params, requirePageSession()]);

  return <PersonAccessPageContent id={personId} userId={user.userId} />;
}
