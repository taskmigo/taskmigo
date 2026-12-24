"use client";

import type { AppPage } from "@taskmigo/protocol";
import { useLocale, type Locale } from "next-intl";
import { Suspense, type ReactNode } from "react";
import type { PageContext } from "./catalog/Block.tsx";
import { renderBlock } from "./Catalog.tsx";
import { readDefinition } from "./definition.ts";
import { checkOperation } from "./operations.ts";
import { BlockFailure, RecordPage, type RenderTitle } from "./RecordPage.tsx";
import { SelectionProvider } from "./components/Selection.tsx";
import { InView, ViewProvider } from "./components/Views.tsx";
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

    return { title: renderTitle(), blocks: [undefined], record: undefined, text, blockViews: [], view: undefined };
  }

  const { record, blocks, views } = definition;

  const context: PageContext = {
    userId,
    locale,
    pages: page.pages,
    hasRecord: record !== undefined,
    storageKey: `taskmigo:columns:v1:${page.app}:${page.id}:${userId}`,
    text,
    renderBlock: (block) => renderBlock(block, context),
    template: (value) => textTemplate(value, page.messages, locale),
  };

  const rendered = blocks.map((block, index): ReactNode | undefined => {
    try {
      return renderBlock(block, context);
    } catch (error) {
      console.error(`App page ${page.app}/${page.id}: block ${index + 1} is invalid`, error);

      return;
    }
  });

  return {
    title: record ? undefined : renderTitle(),
    blocks: rendered,
    /** The view that each block belongs to, if any. */
    blockViews: blocks.map((block) => block.view),
    record,
    text,
    view: views[0],
  };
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
  const { title, blocks, blockViews, record, text, view } = renderPage(page, { locale, userId, renderTitle });

  const content = (
    <div className="space-y-6">
      {blocks.map((block, index) => (
        // The blocks of a page never change their order.
        // oxlint-disable-next-line react/no-array-index-key
        // react-doctor-disable-next-line react-doctor/no-array-index-as-key
        <InView key={index} name={blockViews[index]}>
          <div>{block ? <Suspense>{block}</Suspense> : <BlockFailure />}</div>
        </InView>
      ))}
    </div>
  );

  return (
    <SelectionProvider>
      <ViewProvider initial={view}>
        {title}
        {record ? (
          <RecordPage record={record} text={text} renderTitle={renderTitle}>
            {content}
          </RecordPage>
        ) : (
          content
        )}
      </ViewProvider>
    </SelectionProvider>
  );
}
