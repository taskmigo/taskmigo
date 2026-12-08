import { AccountView } from "@/components/account-view";
import { requirePageSession } from "@/page-session";

export default async function AccountPage() {
  const session = await requirePageSession();
  return <AccountView name={session.user.name ?? session.user.id} />;
}
