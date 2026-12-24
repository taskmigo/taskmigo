import type { ReactNode } from "react";
import { button } from "./catalog/Actions.tsx";
import { type CatalogEntry, type PageContext } from "./catalog/Block.tsx";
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
