import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import { TaskmigoBrand } from "@taskmigo/ui/TaskmigoBrand";
import Link from "next/link";

import { routes } from "#/routes.ts";
import { SignOutForm } from "#/internal/runtime/session/SignOutForm.tsx";

export function AccountView({ name }: { name: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 p-6 md:p-10">
      <header className="flex items-center justify-between gap-4">
        <TaskmigoBrand />
        <Link href={routes.overview} className={linkButtonVariants("outline")}>
          Workspace
        </Link>
      </header>
      <Card className="bg-background shadow-none">
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl">Account</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p>Signed in as {name}</p>
          <SignOutForm>
            <Button type="submit" variant="outline">
              Sign out
            </Button>
          </SignOutForm>
        </CardContent>
      </Card>
    </main>
  );
}
