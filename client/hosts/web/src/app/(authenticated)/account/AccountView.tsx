import { SdkReady } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { TaskmigoBrand } from "@taskmigo/ui/TaskmigoBrand";
import type { LocalePreference } from "@taskmigo/foundation/locale";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { routes } from "#/routes.ts";
import { LanguageSetting } from "./LanguageSetting";
import { SignOutForm } from "#/internal/runtime/session/SignOutForm.tsx";

export function AccountView({ name, languagePreference }: { name: string; languagePreference: LocalePreference }) {
  const t = useTranslations("account");

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 p-6 md:p-10">
      <header className="flex items-center justify-between gap-4">
        <TaskmigoBrand />
        <Link href={routes.overview} className={linkButtonVariants("outline")}>
          {t("workspace")}
        </Link>
      </header>
      <Card className="bg-background shadow-none">
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl">{t("title")}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p>{t("signedInAs", { name })}</p>
          <SdkReady fallback={<Skeleton aria-hidden="true" className="h-9 w-48" />}>
            <LanguageSetting preference={languagePreference} />
          </SdkReady>
          <SignOutForm>
            <Button type="submit" variant="outline">
              {t("signOut")}
            </Button>
          </SignOutForm>
        </CardContent>
      </Card>
    </main>
  );
}
