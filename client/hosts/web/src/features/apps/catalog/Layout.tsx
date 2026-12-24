import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import type { ReactNode } from "react";
import { z } from "zod";
import { Section } from "#/features/shared/Section.tsx";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { condition, isMet } from "../conditions.ts";
import { CollapsibleSection } from "../components/CollapsibleSection.tsx";
import { panelGrid } from "../components/panel.ts";
import { Workspace } from "../components/Workspace.tsx";
import { WithRecord } from "../RecordPage.tsx";
import { component, slotsOf } from "./Block.tsx";

export const pageHeader = component(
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
);

export const sectionBlock = component(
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
);

/** Two areas next to each other, which stack on a narrow screen. */
export const columns = component(
  z.strictObject({}),
  (_, context, block) => {
    const { main, aside } = slotsOf(block, ["main", "aside"], context);

    return (
      <div className={panelGrid}>
        <div className="min-w-0 space-y-4">{main}</div>
        <div className="min-w-0 space-y-4">{aside}</div>
      </div>
    );
  },
  ["slots"],
);

export const tabs = component(
  z.strictObject({
    label: z.string(),
    /** Each tab draws the slot with its name. */
    tabs: z.array(z.strictObject({ slot: z.string(), label: z.string() })).min(1),
  }),
  ({ label, tabs: items }, context, block) => {
    const content: Readonly<Record<string, ReactNode>> = slotsOf(
      block,
      items.map(({ slot }) => slot),
      context,
    );

    return (
      <Tabs defaultValue={items[0]?.slot}>
        <TabsList aria-label={context.text(label)}>
          {items.map((item) => (
            <TabsTrigger key={item.slot} value={item.slot}>
              {context.text(item.label)}
            </TabsTrigger>
          ))}
        </TabsList>
        {/* Every tab stays mounted, so that switching between them keeps unsaved edits. */}
        {items.map(({ slot }) => (
          <TabsContent key={slot} value={slot} keepMounted>
            {content[slot]}
          </TabsContent>
        ))}
      </Tabs>
    );
  },
  ["slots"],
);

/** The main area with a panel beside it that stays in view, and more below. */
export const workspace = component(
  z.strictObject({
    mainLabel: z.string(),
    /** Shows the main area only for some records. */
    mainVisible: condition.optional(),
    asideLabel: z.string(),
    asideTitle: z.string(),
    belowLabel: z.string().optional(),
  }),
  ({ mainLabel, mainVisible, asideLabel, asideTitle, belowLabel }, context, block) => {
    const { text } = context;
    const { main, aside, below } = slotsOf(block, ["main", "aside", "below"], context);
    const mainPart = { label: text(mainLabel), content: main };

    const parts = {
      aside: { label: text(asideLabel), title: text(asideTitle), content: aside },
      below: below && belowLabel !== undefined ? { label: text(belowLabel), content: below } : undefined,
    };

    return mainVisible ? (
      <WithRecord>
        {(record) => <Workspace {...parts} main={isMet(mainVisible, record) ? mainPart : undefined} />}
      </WithRecord>
    ) : (
      <Workspace {...parts} main={mainPart} />
    );
  },
  ["slots"],
);
