"use client";

import type { AppPage } from "@taskmigo/protocol";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { useLocale, useTranslations, type Locale } from "next-intl";
import { Suspense, type ReactNode } from "react";
import { namesPage, renderBlock, type RenderTitle } from "./Catalog.tsx";
import { readDefinition } from "./definition.ts";
import { resolveText } from "./text.ts";

interface Viewer {
  locale: Locale;
  userId: string;
  renderTitle: RenderTitle;
}

/** Returns the blocks of a page. `undefined` marks a block that cannot be shown; the others keep working. */
export function renderPage(page: AppPage, { locale, userId, renderTitle }: Viewer) {
  let blocks;
  try {
    blocks = readDefinition(page);
  } catch (error) {
    console.error(`App page ${page.app}/${page.id} is invalid`, error);

    return { title: renderTitle(), blocks: [undefined] };
  }

  let named = false;

  const rendered = blocks.map((block, index): ReactNode | undefined => {
    try {
      const content = renderBlock(block, {
        source: block.source,
        userId,
        renderTitle,
        text: (value) => resolveText(value, page.messages, locale),
      });

      named ||= namesPage(block);

      return content;
    } catch (error) {
      console.error(`App page ${page.app}/${page.id}: block ${index + 1} is invalid`, error);

      return;
    }
  });

  return { title: named ? undefined : renderTitle(), blocks: rendered };
}

/** Draws the page of an app with the components of the catalog. */
export function AppPageView({
  page,
  userId,
  renderTitle,
}: {
  page: AppPage;
  userId: string;
  renderTitle: RenderTitle;
}) {
  const locale = useLocale();
  const t = useTranslations("errors");
  const { title, blocks } = renderPage(page, { locale, userId, renderTitle });

  return (
    <>
      {title}
      <div className="space-y-6">
        {blocks.map((block, index) => (
          // The blocks of a page never change their order.
          // oxlint-disable-next-line react/no-array-index-key
          // react-doctor-disable-next-line react-doctor/no-array-index-as-key
          <div key={index}>
            {block ? (
              <Suspense>{block}</Suspense>
            ) : (
              <Alert variant="destructive">
                <AlertTitle>{t("pageBlock")}</AlertTitle>
              </Alert>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
