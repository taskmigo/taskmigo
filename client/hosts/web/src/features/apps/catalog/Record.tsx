import { fieldDataType } from "@taskmigo/protocol";
import { lazy } from "react";
import { z } from "zod";
import { AppearanceTile } from "../components/AppearanceBadge.tsx";
import { DataTypeIcon } from "../components/DataTypeIcon.tsx";
import { detailDynamic, detailField, detailLayout, DetailList } from "../components/DetailList.tsx";
import { RecordHeading } from "../components/RecordHeading.tsx";
import { RelationList } from "../components/RelationList.tsx";
import { badgeStyle, StatusBadge } from "../components/StatusBadge.tsx";
import { condition, isMet } from "../conditions.ts";
import { checkReferences, dataSource } from "../definition.ts";
import { displayText } from "../display-text.ts";
import { valueDefinitions } from "../dynamic-values.ts";
import { relation, relationList } from "../form-fields.ts";
import { readChoices, readInherited } from "../form-values.ts";
import { checkOperation, checkPagedOperation, type AppRecord } from "../operations.ts";
import { readPath } from "../references.ts";
import {
  callOf,
  callTexts,
  checkEvents,
  checkSource,
  component,
  slotsOf,
  translated,
  translatedBadge,
  translatedReference,
  withPageRecord,
  withRecord,
} from "./Block.tsx";

const MarkdownValue = lazy(async () => {
  const { MarkdownValue } = await import("../components/MarkdownValue.tsx");

  return { default: MarkdownValue };
});

const ChangeHistory = lazy(async () => {
  const { ChangeHistory } = await import("../components/history/ChangeHistory.tsx");

  return { default: ChangeHistory };
});

const VersionHistory = lazy(async () => {
  const { VersionHistory } = await import("../components/schema/VersionHistory.tsx");

  return { default: VersionHistory };
});

/** The icon of the record: the color and icon that a user gave it, or one for its data type. */
const tile = z.union([
  z.strictObject({ color: z.string(), icon: z.string() }),
  z.strictObject({ dataType: z.string() }),
]);

function drawTile(shown: z.output<typeof tile>, record: AppRecord) {
  if ("dataType" in shown) {
    return <DataTypeIcon dataType={fieldDataType.parse(readPath(record, shown.dataType))} size="lg" />;
  }

  return <AppearanceTile color={readPath(record, shown.color)} icon={readPath(record, shown.icon)} />;
}

export const recordHeader = component(
  z.strictObject({
    title: z.string(),
    subtitle: z.string().optional(),
    avatar: z.boolean().default(false),
    tile: tile.optional(),
    badge: badgeStyle.extend({ field: z.string() }).optional(),
  }),
  ({ title, subtitle, avatar, tile: shown, badge }, context, block) => {
    const { actions } = slotsOf(block, ["actions"], context);
    const style = badge && translatedBadge(badge, context);

    return withPageRecord(block, (record) => {
      const read = (field: string) => displayText(readPath(record, field), context.locale) ?? "—";

      return (
        <RecordHeading
          title={read(title)}
          avatar={avatar ? read(title) : undefined}
          tile={shown && drawTile(shown, record)}
          actions={
            actions && (
              <div className="flex w-full flex-wrap gap-2 empty:hidden *:flex-1 sm:w-auto sm:*:flex-none">
                {actions}
              </div>
            )
          }
        >
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {subtitle !== undefined && (
              <p className="font-mono text-sm break-words text-muted-foreground">{read(subtitle)}</p>
            )}
            {badge && style && <StatusBadge value={readPath(record, badge.field)} {...style} />}
          </div>
        </RecordHeading>
      );
    });
  },
  ["data", "slots"],
);

export const detailList = component(
  z.strictObject({
    title: z.string().optional(),
    layout: detailLayout.default("wide"),
    fields: z.array(detailField).min(1),
    dynamic: detailDynamic.optional(),
    /** A plain list stands beside a main area for these records. */
    beside: condition.optional(),
  }),
  ({ title, layout, fields, dynamic, beside }, context, block) => {
    const { text } = context;

    const content = {
      title: title === undefined ? undefined : text(title),
      layout,
      dynamic,
      fields: fields.map((field) => ({
        ...field,
        label: text(field.label),
        values: translated(field.values, context),
        reference: translatedReference(field.reference, context),
      })),
    };

    return withRecord(block, (record) => (
      <DetailList {...content} beside={beside !== undefined && isMet(beside, record)} record={record} />
    ));
  },
  ["data"],
);

/** One long text of the record, written as Markdown. */
export const markdownValue = component(
  z.strictObject({ definitions: z.string(), values: z.string(), name: z.string() }),
  (content, _, block) => withPageRecord(block, (record) => <MarkdownValue {...content} record={record} />),
  ["data"],
);

/** What changed in a record, who did it and when. */
export const changeHistory = component(
  z.strictObject({
    title: z.string(),
    changes: dataSource,
    /** The names of the fixed fields. */
    labels: z.record(z.string(), z.string()).default({}),
    /** Where the record has the definitions of its other fields, and how their recorded names start. */
    dynamic: z.strictObject({ definitions: z.string(), prefix: z.string() }).optional(),
  }),
  ({ title, changes, labels, dynamic }, context, block) => {
    checkSource(changes);
    checkPagedOperation(changes.operation);
    const names = translated(labels, context);
    const heading = context.text(title);

    return withPageRecord(block, (record) => (
      <ChangeHistory
        source={changes}
        title={heading}
        names={{
          labels: names,
          prefix: dynamic?.prefix ?? "",
          definitions: dynamic ? valueDefinitions.parse(readPath(record, dynamic.definitions) ?? []) : [],
        }}
      />
    ));
  },
  ["data"],
);

/** The versions of a schema, with an editor for the next one. */
export const versionHistory = component(
  z.strictObject({
    title: z.string(),
    description: z.string(),
    createLabel: z.string(),
    failed: z.string(),
    /** Reads one version, which `$version` names. */
    version: dataSource,
    /** Lists the fields that a version can have. */
    registry: dataSource,
  }),
  ({ title, description, createLabel, failed, version, registry }, context, block) => {
    const { text } = context;
    const { source } = block;
    checkEvents(block, ["activate"]);
    if (!source) {
      throw new TypeError("VersionHistory needs data");
    }
    const activate = callOf(block, "activate");
    checkReferences(version.input, ["version"]);
    checkReferences(activate.input, ["version", "form"]);
    checkOperation(version.operation, Object.keys(version.input ?? {}));
    checkSource(source);
    checkSource(registry);

    return (
      <VersionHistory
        versions={source}
        version={version}
        registry={registry}
        activate={callTexts(activate, context)}
        title={text(title)}
        description={text(description)}
        createLabel={text(createLabel)}
        failed={text(failed)}
      />
    );
  },
  ["data", "actions"],
);

export const relationListBlock = component(
  z.strictObject({ ...relationList, relations: z.array(relation).min(1) }),
  ({ label, searchLabel, sources, relations }, { text, template }, block) => {
    const sourceLabels = Object.fromEntries(Object.entries(sources).map(([kind, value]) => [kind, template(value)]));
    const kinds = relations.map((item) => ({ ...item, label: text(item.label) }));
    const texts = { label: text(label), searchLabel: text(searchLabel) };

    return withRecord(block, (record) => (
      <RelationList
        {...texts}
        sourceLabels={sourceLabels}
        relations={kinds.map((item) => ({
          ...item,
          assigned: readChoices(record, item.assigned),
          inherited: readInherited(record, item.inherited),
        }))}
      />
    ));
  },
  ["data"],
);
