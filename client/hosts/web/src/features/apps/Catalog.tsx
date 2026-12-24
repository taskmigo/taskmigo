import { userDetailEnvelope } from "@taskmigo/protocol";
import { UserPlus } from "lucide-react";
import { Fragment, lazy, type ComponentType, type ReactNode } from "react";
import { z } from "zod";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { addressOf, type Block } from "./definition.ts";
import { detailField, DetailList } from "./DetailList.tsx";
import { checkFormReferences, formSection } from "./form-values.ts";
import { changeOperation, listOperation } from "./operations.ts";
import { WithRecord, type RenderTitle } from "./RecordPage.tsx";
import { ResourceTable, tableColumn } from "./ResourceTable.tsx";

export interface PageContext {
  userId: string;
  renderTitle: RenderTitle;
  /** The address of each page of the app. */
  pages: Readonly<Record<string, string>>;
  /** Turns a text of the app into what the user reads. */
  text: (value: string) => string;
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

/** A component that shows the record of the page. */
function recordPart<S extends z.ZodType, R extends z.ZodType>(
  schema: S,
  record: R,
  render: (record: z.output<R>, properties: z.output<S>, context: PageContext) => ReactNode,
) {
  return component(
    schema,
    (properties, context, { aboutRecord }) => {
      if (!aboutRecord) {
        throw new TypeError("This component needs the record of the page as its data");
      }

      return <WithRecord schema={record}>{(value) => render(value, properties, context)}</WithRecord>;
    },
    ["data"],
  );
}

const formIcons = { "user-plus": UserPlus } as const;

// Each screen loads when a page first shows it, so that the catalog does not grow every page.
const PeopleList = lazy(async () => {
  const { PeopleList } = await import("#/features/identity/PeopleList.tsx");

  return { default: PeopleList };
});

const TicketList = lazy(async () => {
  const { Tickets } = await import("#/features/ticketing/tickets/Tickets.tsx");

  return { default: Tickets };
});

const AppForm = lazy(async () => {
  const { AppForm } = await import("./AppForm.tsx");

  return { default: AppForm };
});

const EffectiveStatements = lazy(async () => {
  const { EffectiveStatements } = await import("#/features/identity/EffectiveStatements.tsx");

  return { default: EffectiveStatements };
});

const PersonHeader = lazy(async () => {
  const { PersonHeader } = await import("#/features/identity/PersonHeader.tsx");

  return { default: PersonHeader };
});

const PersonAccess = lazy(async () => {
  const { PersonAccess } = await import("#/features/identity/PersonHeader.tsx");

  return { default: PersonAccess };
});

const PlaygroundLink = lazy(async () => {
  const { PlaygroundLink } = await import("#/features/authorization/playground/PlaygroundLink.tsx");

  return { default: PlaygroundLink };
});

/** The components that a page of an app can use. */
const catalog: Readonly<Record<string, CatalogEntry>> = {
  PageHeader: component(
    z.strictObject({ title: z.string(), description: z.string().optional() }),
    ({ title, description }, context, { slots: { actions, ...others } }) => {
      if (Object.keys(others).length > 0) {
        throw new TypeError("PageHeader only has the slot actions");
      }

      return (
        <ListHeading
          title={context.text(title)}
          description={description === undefined ? undefined : context.text(description)}
          action={actions?.map((block) => (
            <Fragment key={block.component}>{renderBlock(block, context)}</Fragment>
          ))}
        />
      );
    },
    ["slots"],
  ),
  ResourceTable: component(
    z.strictObject({ columns: z.array(tableColumn).min(1) }),
    ({ columns }, { text }, { source }) => {
      if (!source || source.input) {
        throw new TypeError("ResourceTable needs data, and chooses the page of it itself");
      }
      listOperation(source.operation);

      return (
        <ResourceTable
          operation={source.operation}
          columns={columns.map((column) => ({ ...column, label: text(column.label) }))}
        />
      );
    },
    ["data"],
  ),
  DetailList: recordPart(
    z.strictObject({ title: z.string(), fields: z.array(detailField).min(1) }),
    z.record(z.string(), z.unknown()),
    (record, { title, fields }, { text }) => (
      <DetailList
        title={text(title)}
        fields={fields.map((field) => ({ ...field, label: text(field.label) }))}
        record={record}
      />
    ),
  ),
  Form: component(
    z.strictObject({
      title: z.string(),
      description: z.string(),
      icon: z.enum(["user-plus"]),
      submitLabel: z.string(),
      submittingLabel: z.string(),
      cancelLabel: z.string(),
      failed: z.string(),
      sections: z.array(formSection).min(1),
    }),
    ({ sections, icon, ...texts }, { text, pages }, { on: { submit, cancel, ...others } }) => {
      if (!submit || !("call" in submit) || !cancel || !("navigate" in cancel) || Object.keys(others).length > 0) {
        throw new TypeError("Form needs an action that calls an operation on submit, and one that navigates on cancel");
      }
      const fields = sections.flatMap((section) => section.fields);
      if (new Set(fields.map(({ name }) => name)).size < fields.length) {
        throw new TypeError("Two fields of a form have the same name");
      }
      checkFormReferences(submit.input, fields);
      changeOperation(submit.call, submit.input);

      return (
        <AppForm
          title={text(texts.title)}
          description={text(texts.description)}
          submitLabel={text(texts.submitLabel)}
          submittingLabel={text(texts.submittingLabel)}
          cancelLabel={text(texts.cancelLabel)}
          failed={text(texts.failed)}
          icon={formIcons[icon]}
          sections={sections.map((section) => ({
            title: text(section.title),
            fields: section.fields.map((field) =>
              field.type === "access" ? field : { ...field, label: text(field.label) },
            ),
          }))}
          submit={{
            ...submit,
            onError: Object.fromEntries(
              Object.entries(submit.onError).map(([status, message]) => [status, text(message)]),
            ),
          }}
          cancelPath={addressOf(cancel.navigate, pages)}
          pages={pages}
        />
      );
    },
    ["actions"],
  ),

  // Parts of a page that belong to one kind of data.
  PersonHeader: recordPart(z.strictObject({}), userDetailEnvelope.shape.data, (person) => (
    <PersonHeader person={person} />
  )),
  PersonAccess: recordPart(
    z.strictObject({ title: z.string() }),
    userDetailEnvelope.shape.data,
    (person, { title }, { text }) => <PersonAccess person={person} title={text(title)} />,
  ),
  EffectiveStatements: component(z.strictObject({ id: z.string() }), ({ id }) => <EffectiveStatements id={id} />),
  PlaygroundLink: component(z.strictObject({ label: z.string() }), ({ label }, { text }) => (
    <PlaygroundLink label={text(label)} />
  )),
  UserRetention: screen(
    lazy(async () => {
      const { UserRetention } = await import("#/features/configuration/UserRetention.tsx");

      return { default: UserRetention };
    }),
  ),

  // Whole screens. Their texts, forms and actions stay in React.
  PeopleList: component(z.strictObject({}), (_, { userId }) => <PeopleList userId={userId} />),
  TicketList: component(z.strictObject({}), (_, { userId }) => <TicketList userId={userId} />),
  PersonEdit: recordScreen(
    lazy(async () => {
      const { EditPerson } = await import("#/features/identity/EditPerson.tsx");

      return { default: EditPerson };
    }),
  ),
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
