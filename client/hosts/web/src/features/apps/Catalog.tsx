import type { ComponentType, ReactNode } from "react";
import { lazy } from "react";
import { z } from "zod";
import { button } from "./catalog/Actions.tsx";
import { component, type CatalogEntry, type PageContext } from "./catalog/Block.tsx";
import { form, panelForm } from "./catalog/Form.tsx";
import { columns, pageHeader, sectionBlock, tabs, workspace } from "./catalog/Layout.tsx";
import {
  changeHistory,
  detailList,
  markdownValue,
  recordHeader,
  relationListBlock,
  versionHistory,
} from "./catalog/Record.tsx";
import { resourceTable } from "./catalog/Table.tsx";
import type { Block } from "./definition.ts";

/** A whole screen without props. */
function screen(Screen: ComponentType) {
  return component(z.strictObject({}), () => <Screen />);
}

/** The components that a page of an app can use. */
const catalog: Readonly<Record<string, CatalogEntry>> = {
  Button: button,
  ChangeHistory: changeHistory,
  Columns: columns,
  DetailList: detailList,
  Form: form,
  MarkdownValue: markdownValue,
  PageHeader: pageHeader,
  PanelForm: panelForm,
  RecordHeader: recordHeader,
  RelationList: relationListBlock,
  ResourceTable: resourceTable,
  Section: sectionBlock,
  Tabs: tabs,
  VersionHistory: versionHistory,
  Workspace: workspace,

  // Whole screens. Their texts, forms and actions stay in React.
  StatementPlayground: screen(
    lazy(async () => {
      const { StatementPlayground } = await import("#/features/authorization/playground/StatementPlayground.tsx");

      return { default: StatementPlayground };
    }),
  ),
};

function entryOf(name: string) {
  const entry = Object.hasOwn(catalog, name) ? catalog[name] : undefined;
  if (!entry) {
    throw new TypeError(`Unknown component: ${name}`);
  }

  return entry;
}

export function renderBlock(block: Block, context: PageContext): ReactNode {
  const { render, accepts } = entryOf(block.component);

  const extras = {
    data: block.source !== undefined,
    actions: Object.keys(block.on).length > 0,
    slots: Object.keys(block.slots).length > 0,
  };

  for (const kind of ["data", "actions", "slots"] as const) {
    if (extras[kind] && !accepts.includes(kind)) {
      throw new TypeError(`${block.component} does not use ${kind}`);
    }
  }

  return render(block, context);
}
