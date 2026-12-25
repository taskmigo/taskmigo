import preview from "#storybook/preview";
import { fn } from "storybook/test";

import { ConfirmDialog } from "./ConfirmDialog";

const dialog = {
  root: { open: true, onOpenChange: fn(), onOpenChangeComplete: fn() },
  close: fn(),
  run: fn(),
  pending: false,
  error: undefined,
  clearError: fn(),
};

const meta = preview.meta({
  component: ConfirmDialog,
  args: {
    title: "Archive ticket field?",
    description: "An archived field cannot be used in new templates. This cannot be undone.",
    confirmLabel: "Archive field",
    cancelLabel: "Cancel",
    pendingLabel: "Archiving",
    onConfirm: fn(),
    failure: ({ message }) => ({ title: "The field was not archived", description: message }),
    dialog,
  },
});

export const Question = meta.story();

export const Pending = meta.story({ args: { dialog: { ...dialog, pending: true } } });

export const Failed = meta.story({ args: { dialog: { ...dialog, error: new Error("The server did not answer.") } } });
