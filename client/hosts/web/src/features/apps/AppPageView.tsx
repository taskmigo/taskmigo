"use client";

import type { AppPage } from "@taskmigo/protocol";
import { useLocale, type Locale } from "next-intl";
import { Suspense, type ReactNode } from "react";
import { namesPage, renderBlock } from "./Catalog.tsx";
import { readDefinition } from "./definition.ts";
import { checkOperation } from "./operations.ts";
import { BlockFailure, RecordPage, type RenderTitle } from "./RecordPage.tsx";
import { SelectionProvider } from "./components/Selection.tsx";
import { resolveText, textTemplate } from "./text.ts";

interface Viewer {
  locale: Locale;
  userId: string;
  renderTitle: RenderTitle;
}

/** Returns the blocks of a page. `undefined` marks a block that cannot be shown; the others keep working. */
export function renderPage(page: AppPage, { locale, userId, renderTitle }: Viewer) {
  const text = (value: string) => resolveText(value, page.messages, locale);

  let definition;
  try {
    definition = readDefinition(page, userId);
    if (definition.record) {
      const { source, loading, failed, unavailable } = definition.record;
      checkOperation(source.operation, Object.keys(source.input ?? {}));
      for (const value of [loading, failed, unavailable.title, unavailable.description]) {
        text(value);
      }
    }
  } catch (error) {
    console.error(`App page ${page.app}/${page.id} is invalid`, error);

    return { title: renderTitle(), blocks: [undefined], record: undefined, text };
  }

  const { record, blocks } = definition;
  let named = record !== undefined;

  const context = {
    userId,
    renderTitle,
    pages: page.pages,
    hasRecord: record !== undefined,
    storageKey: `taskmigo:columns:v1:${page.app}:${page.id}:${userId}`,
    text,
    template: (value: string) => textTemplate(value, page.messages, locale),
  };

  const rendered = blocks.map((block, index): ReactNode | undefined => {
    try {
      const content = renderBlock(block, context);

      named ||= namesPage(block);

      return content;
    } catch (error) {
      console.error(`App page ${page.app}/${page.id}: block ${index + 1} is invalid`, error);

      return;
    }
  });

  return { title: named ? undefined : renderTitle(), blocks: rendered, record, text };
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
  const { title, blocks, record, text } = renderPage(page, { locale, userId, renderTitle });

  const content = (
    <div className="space-y-6">
      {blocks.map((block, index) => (
        // The blocks of a page never change their order.
        // oxlint-disable-next-line react/no-array-index-key
        // react-doctor-disable-next-line react-doctor/no-array-index-as-key
        <div key={index}>{block ? <Suspense>{block}</Suspense> : <BlockFailure />}</div>
      ))}
    </div>
  );

  return (
    <SelectionProvider>
      {title}
      {record ? (
        <RecordPage record={record} text={text} renderTitle={renderTitle}>
          {content}
        </RecordPage>
      ) : (
        content
      )}
    </SelectionProvider>
  );
}
