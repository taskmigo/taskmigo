import { useEffect } from "react";

import { CredentialError, CredentialFields } from "@taskmigo/ui/Credentials";
import { englishLabels, UiLabelsProvider } from "@taskmigo/ui/Labels";
import { TaskmigoBrand } from "@taskmigo/ui/TaskmigoBrand";

import { ClarityMotif } from "./ClarityMotif";
import type { LoginContext } from "./login-context";
import { loginText, pickLoginLocale } from "./login-text";

/** React owns the native form; Spring Security owns authentication and verifies the supplied token. */
export function LoginScreen({ loginFailed, csrf }: LoginContext) {
  const locale = pickLoginLocale(navigator.languages);
  const text = loginText[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = `${text.title} · Taskmigo`;
  }, [locale, text.title]);

  return (
    <UiLabelsProvider labels={{ ...englishLabels, credentials: text.credentials }}>
      <main className="grid min-h-dvh bg-card lg:grid-cols-[3fr_2fr] lg:bg-background">
        <div className="flex min-w-0 flex-col">
          <header className="relative overflow-hidden px-6 pt-8 pb-14 sm:px-12 lg:p-12">
            <TaskmigoBrand />
            <p className="mt-4 text-sm font-medium text-muted-foreground lg:hidden">{text.tagline}</p>
            <div className="pointer-events-none absolute top-0 right-0 w-40 opacity-70 sm:w-48 lg:hidden">
              <ClarityMotif />
            </div>
          </header>

          <div className="-mt-6 flex flex-1 flex-col rounded-t-3xl border-t bg-background px-6 pt-10 pb-8 sm:px-12 lg:mt-0 lg:items-center lg:justify-center lg:rounded-none lg:border-0 lg:py-12">
            <section className="mx-auto w-full max-w-sm" aria-labelledby="login-title">
              <p className="mb-3 text-xs font-medium tracking-widest text-primary uppercase">{text.eyebrow}</p>
              <h1 id="login-title" className="text-4xl font-semibold tracking-tight sm:text-5xl">
                {text.title}
              </h1>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">{text.intro}</p>

              {loginFailed && (
                <div className="mt-6">
                  <CredentialError />
                </div>
              )}

              <form action="/login" method="post" className="mt-8 grid gap-5">
                {csrf && <input type="hidden" name={csrf.parameterName} value={csrf.token} />}
                <CredentialFields />
              </form>
            </section>
            <footer className="mx-auto mt-auto w-full max-w-sm pt-12 text-xs text-muted-foreground lg:mt-0 lg:pt-10">
              {text.footer}
            </footer>
          </div>
        </div>

        <aside className="hidden min-w-0 p-4 pl-0 lg:flex" aria-label={text.brand}>
          <div className="relative flex w-full flex-col justify-between overflow-hidden rounded-2xl border bg-card p-10 xl:p-14">
            <div className="flex flex-1 items-center justify-center">
              <ClarityMotif />
            </div>
            <div className="relative max-w-xs pb-2">
              <p className="mb-3 text-xs font-medium tracking-widest text-muted-foreground uppercase">{text.vision}</p>
              <p className="text-2xl font-medium tracking-tight text-foreground/80 xl:text-3xl">{text.tagline}</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{text.visionLine}</p>
            </div>
          </div>
        </aside>
      </main>
    </UiLabelsProvider>
  );
}
