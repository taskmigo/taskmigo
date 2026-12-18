import { linkButtonVariants } from "@taskmigo/ui/Button";
import { TaskmigoBrand } from "@taskmigo/ui/TaskmigoBrand";
import { ArrowRight } from "lucide-react";
import { redirect } from "next/navigation";

import { getSession } from "#/internal/server/auth/index.ts";
import { HomeMotif } from "./_components/HomeMotif";
import { routes } from "#/routes.ts";
import { signInPath } from "#/internal/shared/auth-navigation.ts";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (await getSession()) {
    redirect(routes.overview);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-10">
          <TaskmigoBrand />
          {/* OAuth initiation requires a document navigation, not speculative router fetching. */}
          <a href={signInPath()} className={linkButtonVariants("outline", "h-11")}>
            Sign in
          </a>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-8 px-6 py-10 lg:grid-cols-2 lg:gap-16 lg:px-10">
        <div className="order-2 space-y-6 lg:order-1">
          <p className="text-xs font-medium tracking-widest text-primary uppercase">Your workspace</p>
          <h1 className="max-w-xl text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">Work, made clear.</h1>
          <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
            Organize work, track tickets, and bring clarity to your team&apos;s everyday tasks.
          </p>
          <a href={signInPath()} className={linkButtonVariants("default", "h-12 w-full sm:w-auto", "lg")}>
            Open workspace <ArrowRight />
          </a>
        </div>
        <div className="order-1 flex items-center justify-center rounded-2xl border bg-card p-6 lg:order-2 lg:min-h-120 lg:p-12">
          <HomeMotif />
        </div>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-6 py-5 text-xs text-muted-foreground lg:px-10">
          <span>Taskmigo</span>
          <span>Bring clarity to complexity.</span>
        </div>
      </footer>
    </div>
  );
}
