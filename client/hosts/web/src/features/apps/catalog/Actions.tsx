import type { ReactNode } from "react";
import { z } from "zod";
import { ConfirmButton, LinkButton, SelectionButton, ViewButton, WhenReadable } from "../components/ActionButton.tsx";
import type { BulkActionContent } from "../components/BulkActionDialog.tsx";
import { condition, isMet } from "../conditions.ts";
import { addressOf, checkReferences, type BulkAction } from "../definition.ts";
import { iconName } from "../icons.ts";
import { checkOperation } from "../operations.ts";
import { WithRecord } from "../RecordPage.tsx";
import { callTexts, checkSource, component, translated, type PageContext } from "./Block.tsx";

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

export const button = component(
  z.strictObject({
    label: z.string(),
    icon: iconName.optional(),
    primary: z.boolean().default(false),
    /** Warns that the action cannot be undone. */
    destructive: z.boolean().default(false),
    /** The title of a failure. */
    failed: z.string().optional(),
    /** Shows the button only for some records. */
    visible: condition.optional(),
    /** Shows the button only when one row of its data meets all of these. */
    having: z.array(condition).default([]),
  }),
  ({ label, icon, primary, destructive, failed, visible, having }, context, { source, on: { press, ...others } }) => {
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
    } else if ("show" in press) {
      button = <ViewButton label={text} icon={icon} view={press.show} primary={primary} />;
    } else if (press.confirm) {
      checkReferences(press.input, []);

      button = (
        <ConfirmButton
          label={text}
          icon={icon}
          destructive={destructive}
          failed={failed === undefined ? undefined : context.text(failed)}
          action={callTexts(press, context)}
          pages={context.pages}
        />
      );
    } else {
      throw new TypeError("Button asks before it calls an operation");
    }
    if (source) {
      checkSource(source);

      button = (
        <WhenReadable source={source} having={having}>
          {button}
        </WhenReadable>
      );
    } else if (having.length > 0) {
      throw new TypeError("Button needs data to look for a row");
    }

    return visible ? <WithRecord>{(record) => isMet(visible, record) && button}</WithRecord> : button;
  },
  ["data", "actions"],
);
