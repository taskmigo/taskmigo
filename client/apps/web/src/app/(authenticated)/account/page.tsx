import { AccountView } from "#/components/account-view.tsx";
import { requirePageSession } from "#/page-session.ts";

export default async function AccountPage() {
  const session = await requirePageSession();

  return <AccountView name={session.user.name ?? session.user.id} />;
}
