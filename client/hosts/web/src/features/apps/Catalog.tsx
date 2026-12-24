import { lazy, type ComponentType, type ReactNode } from "react";
import { z } from "zod";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import type { Block, DataSource } from "./definition.ts";
import { listOperation } from "./operations.ts";
import { ResourceTable } from "./ResourceTable.tsx";

/** Names the page in the header. A page about one record passes the name of the record once it is known. */
export type RenderTitle = (state?: { title?: string | undefined; loading: boolean }) => ReactNode;

export interface BlockContext {
  userId: string;
  renderTitle: RenderTitle;
  source: DataSource | undefined;
  /** Turns a text of the app into what the user reads. */
  text: (value: string) => string;
}

interface CatalogEntry {
  /** Checks the props of a block and returns what draws it. Throws when the block is wrong. */
  render: (properties: Block["props"], context: BlockContext) => ReactNode;
  /** The component names the page itself, so the page must not do it as well. */
  namesPage?: boolean;
}

function component<S extends z.ZodType>(
  schema: S,
  render: (properties: z.output<S>, context: BlockContext) => ReactNode,
): CatalogEntry {
  return { render: (properties, context) => render(schema.parse(properties), context) };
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

// Each screen loads when a page first shows it, so that the catalog does not grow every page.
const PeopleList = lazy(async () => {
  const { PeopleList } = await import("#/features/identity/PeopleList.tsx");

  return { default: PeopleList };
});

const TicketList = lazy(async () => {
  const { Tickets } = await import("#/features/ticketing/tickets/Tickets.tsx");

  return { default: Tickets };
});

/** The components that a page of an app can use. */
const catalog: Readonly<Record<string, CatalogEntry>> = {
  PageHeader: component(
    z.strictObject({ title: z.string(), description: z.string() }),
    ({ title, description }, { text }) => <ListHeading title={text(title)} description={text(description)} />,
  ),
  ResourceTable: component(
    z.strictObject({ columns: z.array(z.strictObject({ field: z.string(), label: z.string() })).min(1) }),
    ({ columns }, { source, text }) => {
      if (!source) {
        throw new TypeError("ResourceTable needs data");
      }
      listOperation(source.operation);

      return (
        <ResourceTable
          operation={source.operation}
          columns={columns.map(({ field, label }) => ({ field, label: text(label) }))}
        />
      );
    },
  ),

  // Whole screens. Their texts, forms and actions stay in React.
  PeopleList: component(z.strictObject({}), (_, { userId }) => <PeopleList userId={userId} />),
  TicketList: component(z.strictObject({}), (_, { userId }) => <TicketList userId={userId} />),
  ConfigurationView: screen(
    lazy(async () => {
      const { ConfigurationView } = await import("#/features/configuration/ConfigurationView.tsx");

      return { default: ConfigurationView };
    }),
  ),
  PersonCreate: screen(
    lazy(async () => {
      const { CreatePerson } = await import("#/features/identity/CreatePerson.tsx");

      return { default: CreatePerson };
    }),
  ),
  PersonDetail: recordScreen(
    lazy(async () => {
      const { PersonDetail } = await import("#/features/identity/PersonDetail.tsx");

      return { default: PersonDetail };
    }),
  ),
  PersonEdit: recordScreen(
    lazy(async () => {
      const { EditPerson } = await import("#/features/identity/EditPerson.tsx");

      return { default: EditPerson };
    }),
  ),
  StatementList: screen(
    lazy(async () => {
      const { AccessRuleList } = await import("#/features/authorization/AccessRuleList.tsx");

      return { default: AccessRuleList };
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

export function renderBlock({ component: name, props }: Pick<Block, "component" | "props">, context: BlockContext) {
  return entryOf(name).render(props, context);
}

export function namesPage({ component: name }: Pick<Block, "component">) {
  return Object.hasOwn(catalog, name) && !!catalog[name]?.namesPage;
}
