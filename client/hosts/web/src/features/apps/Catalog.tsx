import { createElement, Fragment, lazy, type ComponentType, type ReactNode } from "react";
import { z } from "zod";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { LinkButton, SelectionButton, WhenReadable } from "./components/ActionButton.tsx";
import type { BulkActionContent } from "./components/BulkActionDialog.tsx";
import { CollapsibleSection } from "./components/CollapsibleSection.tsx";
import { detailField, DetailList } from "./components/DetailList.tsx";
import { RecordHeading } from "./components/RecordHeading.tsx";
import { RelationList } from "./components/RelationList.tsx";
import { badgeStyle, StatusBadge, type BadgeStyle } from "./components/StatusBadge.tsx";
import { tableCard, tableColumn, tableOptions, tableSelection } from "./components/table-schema.ts";
import { condition, isMet } from "./conditions.ts";
import { addressOf, checkNavigation, type Block, type BulkAction, type DataSource } from "./definition.ts";
import { checkFormReferences, formSection, readChoices, readInherited, relation, relationList } from "./form-values.ts";
import { iconName } from "./icons.ts";
import { checkOperation, checkPagedOperation, type AppRecord } from "./operations.ts";
import { LoadRecord, WithRecord, type RenderTitle } from "./RecordPage.tsx";
import { readPath } from "./references.ts";
import type { Template } from "./text.ts";
import { Section } from "#/features/shared/Section.tsx";

export interface PageContext {
  userId: string;
  renderTitle: RenderTitle;
  /** The address of each page of the app. */
  pages: Readonly<Record<string, string>>;
  /** The page is about one record. */
  hasRecord: boolean;
  /** Names what the browser keeps for this page and user. */
  storageKey: string;
  /** Turns a text of the app into what the user reads. */
  text: (value: string) => string;
  /** Prepares a text whose `{name}` parts come from a record. */
  template: (value: string) => Template;
}

interface CatalogEntry {
  /** Checks the props of a block and returns what draws it. Throws when the block is wrong. */
  render: (block: Block, context: PageContext) => ReactNode;
  /** The component names the page itself, so the page must not do it as well. */
  namesPage?: boolean;
  /** What a block may have besides props. */
  accepts: readonly ("data" | "actions" | "slots")[];
}

function component<S extends z.ZodType>(
  schema: S,
  render: (properties: z.output<S>, context: PageContext, block: Block) => ReactNode,
  accepts: CatalogEntry["accepts"] = [],
): CatalogEntry {
  return { render: (block, context) => render(schema.parse(block.props), context, block), accepts };
}

/** A whole screen without props. */
function screen(Screen: ComponentType) {
  return component(z.strictObject({}), () => <Screen />);
}

/** A whole screen about one record, which names the page after that record. */
function recordScreen(Screen: ComponentType<{ id: string; renderTitle: RenderTitle }>): CatalogEntry {
  return {
    ...component(z.strictObject({ id: z.string() }), ({ id }, { renderTitle }) => (
      <Screen id={id} renderTitle={renderTitle} />
    )),
    namesPage: true,
  };
}

type RenderRecord = (record: AppRecord) => ReactNode;

/** Draws a block with the record of the page, or with a record that the block reads itself. */
function withRecord({ source, aboutRecord }: Block, render: RenderRecord) {
  if (!source) {
    throw new TypeError("This component needs data");
  }
  checkOperation(source.operation, Object.keys(source.input ?? {}));

  return aboutRecord ? <WithRecord>{render}</WithRecord> : <LoadRecord source={source}>{render}</LoadRecord>;
}

/** Draws a block that only works with the record that the page is about. */
function withPageRecord({ aboutRecord }: Block, render: RenderRecord) {
  if (!aboutRecord) {
    throw new TypeError("This component needs the record of the page as its data");
  }

  return <WithRecord>{render}</WithRecord>;
}

function translated(texts: Readonly<Record<string, string>>, { text }: PageContext) {
  return Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, text(value)]));
}

function translatedBadge({ values, tones }: BadgeStyle, context: PageContext): BadgeStyle {
  return { values: translated(values, context), tones };
}

/** Draws the blocks of the slots that a component has. */
function slotsOf<N extends string>({ component: name, slots }: Block, names: readonly N[], context: PageContext) {
  const known = new Set<string>(names);
  if (Object.keys(slots).some((slot) => !known.has(slot))) {
    throw new TypeError(`${name} only has the slots ${names.join(", ")}`);
  }

  return Object.fromEntries(
    names.map((slot) => {
      const blocks = slots[slot];

      return [slot, blocks && createElement(Fragment, undefined, ...blocks.map((item) => renderBlock(item, context)))];
    }),
  ) as Partial<Record<N, ReactNode>>;
}

function bulkContent({ call, input, confirm, report }: BulkAction, context: PageContext): BulkActionContent {
  const { text, template } = context;
  checkOperation(call, Object.keys(input));

  return {
    call,
    input,
    confirm: {
      title: template(confirm.title),
      description: text(confirm.description),
      list: text(confirm.list),
      submitLabel: text(confirm.submitLabel),
      submittingLabel: text(confirm.submittingLabel),
    },
    report: {
      done: text(report.done),
      partial: text(report.partial),
      summary: template(report.summary),
      list: text(report.list),
      reasons: translated(report.reasons, context),
    },
  };
}

const ResourceTable = lazy(async () => {
  const { ResourceTable } = await import("./components/ResourceTable.tsx");

  return { default: ResourceTable };
});

const AppForm = lazy(async () => {
  const { AppForm } = await import("./components/Form.tsx");

  return { default: AppForm };
});

const TicketList = lazy(async () => {
  const { Tickets } = await import("#/features/ticketing/tickets/Tickets.tsx");

  return { default: Tickets };
});

type FormFieldDefinition = z.output<typeof formSection>["fields"][number];

function formFieldTexts(field: FormFieldDefinition, { text, template }: PageContext): FormFieldDefinition {
  if (field.type !== "relations") {
    return { ...field, label: text(field.label) };
  }
  for (const source of Object.values(field.sources)) {
    template(source);
  }

  return {
    ...field,
    label: text(field.label),
    searchLabel: text(field.searchLabel),
    relations: field.relations.map(({ picker, ...item }) => {
      checkPagedOperation(picker.operation, ["search"]);

      return {
        ...item,
        label: text(item.label),
        addLabel: text(item.addLabel),
        picker: {
          operation: picker.operation,
          title: text(picker.title),
          description: text(picker.description),
          selectedLabel: text(picker.selectedLabel),
          searchLabel: text(picker.searchLabel),
          empty: text(picker.empty),
        },
      };
    }),
  };
}

type TableSearch = z.output<typeof tableOptions.search>;

/** Refuses a table whose operation cannot do what the page file asks for. */
function checkTableData(
  source: DataSource | undefined,
  paging: "server" | "local",
  search: TableSearch,
): asserts source is DataSource {
  if (!source) {
    throw new TypeError("ResourceTable needs data");
  }
  const names = Object.keys(source.input ?? {});
  if (paging === "server") {
    const parts = [search?.filters, search?.sorts, search?.expression?.input].filter((name) => name !== undefined);
    checkPagedOperation(source.operation, [...names, ...parts]);
  } else if (search) {
    throw new TypeError("A table that has all rows searches them itself");
  } else {
    checkOperation(source.operation, names);
  }
}

/** The components that a page of an app can use. */
const catalog: Readonly<Record<string, CatalogEntry>> = {
  PageHeader: component(
    z.strictObject({ title: z.string(), description: z.string().optional() }),
    ({ title, description }, context, block) => {
      const { actions } = slotsOf(block, ["actions"], context);

      return (
        <ListHeading
          title={context.text(title)}
          description={description === undefined ? undefined : context.text(description)}
          action={actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
        />
      );
    },
    ["slots"],
  ),
  RecordHeader: component(
    z.strictObject({
      title: z.string(),
      subtitle: z.string().optional(),
      avatar: z.boolean().default(false),
      badge: badgeStyle.extend({ field: z.string() }).optional(),
    }),
    ({ title, subtitle, avatar, badge }, context, block) => {
      const { actions } = slotsOf(block, ["actions"], context);
      const style = badge && translatedBadge(badge, context);

      return withPageRecord(block, (record) => {
        const read = (field: string) => String(readPath(record, field) ?? "—");

        return (
          <RecordHeading
            title={read(title)}
            avatar={avatar ? read(title) : undefined}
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
  ),
  Button: component(
    z.strictObject({
      label: z.string(),
      icon: iconName.optional(),
      primary: z.boolean().default(false),
      /** Shows the button only for some records. */
      visible: condition.optional(),
    }),
    ({ label, icon, primary, visible }, context, { source, on: { press, ...others } }) => {
      if (!press || Object.keys(others).length > 0) {
        throw new TypeError("Button needs an action on press");
      }
      if (visible && !context.hasRecord) {
        throw new TypeError("Button can only depend on the record of the page");
      }
      const text = context.text(label);
      let button: ReactNode;
      if ("navigate" in press) {
        const href = addressOf(press.navigate, context.pages);
        button = <LinkButton label={text} icon={icon} href={href} primary={primary} />;
      } else if ("each" in press) {
        button = <SelectionButton label={text} action={bulkContent(press, context)} />;
      } else {
        throw new TypeError("Button cannot call an operation without a form or a selection");
      }
      if (source) {
        checkOperation(source.operation, Object.keys(source.input ?? {}));
        button = <WhenReadable source={source}>{button}</WhenReadable>;
      }

      return visible ? <WithRecord>{(record) => isMet(visible, record) && button}</WithRecord> : button;
    },
    ["data", "actions"],
  ),
  Section: component(
    z.strictObject({ title: z.string(), description: z.string().optional(), collapsed: z.boolean().default(false) }),
    ({ title, description, collapsed }, context, block) => {
      const { content } = slotsOf(block, ["content"], context);
      const note = description === undefined ? undefined : context.text(description);

      return collapsed ? (
        <CollapsibleSection title={context.text(title)} note={note}>
          {content}
        </CollapsibleSection>
      ) : (
        <Section title={context.text(title)}>
          {note !== undefined && <p className="mb-4 text-sm text-muted-foreground">{note}</p>}
          {content}
        </Section>
      );
    },
    ["slots"],
  ),
  ResourceTable: component(
    z.strictObject({
      ...tableOptions,
      columns: z.array(tableColumn).min(1),
      subject: z.strictObject({ one: z.string(), many: z.string() }).optional(),
      emptyText: z.string().optional(),
      emptyIcon: iconName.optional(),
      defaultSort: z.strictObject({ column: z.string(), description: z.string() }).optional(),
      card: tableCard.optional(),
      selection: tableSelection.optional(),
    }),
    ({ columns, subject, emptyText, defaultSort, selection, search, ...options }, context, { source }) => {
      const { text, template, pages } = context;
      checkTableData(source, options.paging, search);
      const fields = new Set(columns.map(({ field }) => field));
      const { title, subtitle = [], badge } = options.card ?? {};
      const used = [defaultSort?.column, title, ...subtitle, badge].filter((field) => field !== undefined);
      if (fields.size < columns.length || used.some((field) => !fields.has(field))) {
        throw new TypeError("Each column has its own field, and the table only uses fields of its columns");
      }

      return (
        <ResourceTable
          {...options}
          source={source}
          pages={pages}
          storageKey={context.storageKey}
          emptyText={emptyText === undefined ? undefined : text(emptyText)}
          subject={subject && { one: text(subject.one), many: text(subject.many) }}
          defaultSort={defaultSort && { ...defaultSort, description: text(defaultSort.description) }}
          search={search}
          selection={
            selection && {
              ...selection,
              label: template(selection.label),
              allLabel: text(selection.allLabel),
              groupLabel: text(selection.groupLabel),
            }
          }
          columns={columns.map((column) => {
            if (column.link) {
              checkNavigation(column.link, pages, ["row"]);
            }

            return {
              ...column,
              label: text(column.label),
              badge: translatedBadge(column.badge, context),
              filter:
                column.filter?.type === "select"
                  ? {
                      ...column.filter,
                      any: text(column.filter.any),
                      values: translated(column.filter.values, context),
                    }
                  : column.filter,
            };
          })}
        />
      );
    },
    ["data"],
  ),
  DetailList: component(
    z.strictObject({ title: z.string().optional(), fields: z.array(detailField).min(1) }),
    ({ title, fields }, { text }, block) => {
      const content = {
        title: title === undefined ? undefined : text(title),
        fields: fields.map((field) => ({ ...field, label: text(field.label) })),
      };

      return withRecord(block, (record) => <DetailList {...content} record={record} />);
    },
    ["data"],
  ),
  RelationList: component(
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
  ),
  Form: component(
    z.strictObject({
      title: z.string(),
      description: z.string().optional(),
      /** The field of the record that identifies it, shown below the title. */
      subtitle: z.string().optional(),
      icon: iconName.optional(),
      /** The field of the record whose initials are shown. */
      avatar: z.string().optional(),
      submitLabel: z.string(),
      submittingLabel: z.string(),
      cancelLabel: z.string(),
      failed: z.string().optional(),
      review: z.string().optional(),
      sections: z.array(formSection).min(1),
    }),
    ({ sections, icon, subtitle, avatar, ...texts }, context, block) => {
      const { text, template, pages } = context;
      const { submit, cancel, ...others } = block.on;
      if (
        !submit ||
        !("call" in submit) ||
        "each" in submit ||
        !cancel ||
        !("navigate" in cancel) ||
        Object.keys(others).length > 0
      ) {
        throw new TypeError("Form needs an action that calls an operation on submit, and one that navigates on cancel");
      }
      const fields = sections.flatMap((section) => section.fields);
      if (new Set(fields.map(({ name }) => name)).size < fields.length) {
        throw new TypeError("Two fields of a form have the same name");
      }
      checkFormReferences(submit.input, fields);
      checkOperation(submit.call, Object.keys(submit.input));

      const optional = (value: string | undefined) => (value === undefined ? undefined : template(value));
      const title = template(texts.title);
      const description = optional(texts.description);
      const review = optional(texts.review);

      const content = {
        submitLabel: text(texts.submitLabel),
        submittingLabel: text(texts.submittingLabel),
        cancelLabel: text(texts.cancelLabel),
        failed: texts.failed === undefined ? undefined : text(texts.failed),
        icon,
        template,
        sections: sections.map((section) => ({
          title: text(section.title),
          description: section.description === undefined ? undefined : text(section.description),
          fields: section.fields.map((field) => formFieldTexts(field, context)),
        })),
        submit: { ...submit, onError: translated(submit.onError, context) },
        cancelPath: addressOf(cancel.navigate, pages),
        pages,
      };

      const render = (record?: AppRecord) => {
        const values = record ?? {};

        const read = (path: string | undefined) =>
          path === undefined ? undefined : String(readPath(values, path) ?? "—");

        return (
          <AppForm
            {...content}
            title={title(values)}
            description={description?.(values)}
            review={review?.(values)}
            subtitle={read(subtitle)}
            avatar={read(avatar)}
            record={record}
          />
        );
      };

      return block.source ? withPageRecord(block, render) : render();
    },
    ["data", "actions"],
  ),

  // Whole screens. Their texts, forms and actions stay in React.
  TicketList: component(z.strictObject({}), (_, { userId }) => <TicketList userId={userId} />),
  StatementPlayground: screen(
    lazy(async () => {
      const { StatementPlayground } = await import("#/features/authorization/playground/StatementPlayground.tsx");

      return { default: StatementPlayground };
    }),
  ),
  TicketCreate: screen(
    lazy(async () => {
      const { CreateTicket } = await import("#/features/ticketing/tickets/CreateTicket.tsx");

      return { default: CreateTicket };
    }),
  ),
  TicketDetail: recordScreen(
    lazy(async () => {
      const { TicketDetail } = await import("#/features/ticketing/tickets/TicketDetail.tsx");

      return { default: TicketDetail };
    }),
  ),
  TicketFieldDetail: recordScreen(
    lazy(async () => {
      const { TicketFieldDetails } = await import("#/features/ticketing/ticket-fields/TicketFieldDetails.tsx");

      return { default: TicketFieldDetails };
    }),
  ),
  TicketFieldList: screen(
    lazy(async () => {
      const { TicketFieldsManagement } = await import("#/features/ticketing/ticket-fields/TicketFieldsManagement.tsx");

      return { default: TicketFieldsManagement };
    }),
  ),
  TicketTypeDetail: recordScreen(
    lazy(async () => {
      const { TicketTypeDetails } = await import("#/features/ticketing/ticket-types/TicketTypeDetails.tsx");

      return { default: TicketTypeDetails };
    }),
  ),
  TicketTypeList: screen(
    lazy(async () => {
      const { TicketTypesManagement } = await import("#/features/ticketing/ticket-types/TicketTypesManagement.tsx");

      return { default: TicketTypesManagement };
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

export function namesPage({ component: name }: Pick<Block, "component">) {
  return Object.hasOwn(catalog, name) && !!catalog[name]?.namesPage;
}
