import { redirect } from "next/navigation";

import { getSession } from "@/auth";
import { AccountView } from "@/components/account-view";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await getSession();
  if (!session) {
    redirect("/api/auth/login?returnTo=/account");
  }

  return <AccountView name={session.user.name ?? session.user.id} />;
}
