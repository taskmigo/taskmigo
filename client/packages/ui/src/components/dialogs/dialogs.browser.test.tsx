import { cleanup, render } from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Button } from "../button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../dialog";
import { Popover, PopoverContent, PopoverTrigger } from "../popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "../sheet";
import { DialogScope, useDialogs, type DialogControl, type Dialogs } from "./index";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

const dialog = page.getByRole("dialog", { name: "Rename" });
const question = page.getByRole("alertdialog", { name: "Archive field?" });
const button = (name: string) => page.getByRole("button", { name });

const text = {
  title: "Archive field?",
  description: "This cannot be undone.",
  confirmLabel: "Archive",
  cancelLabel: "Keep",
};

function Rename({
  initial,
  save,
  dialog: { root, close, run, pending, error },
}: {
  initial: string;
  save: (name: string) => Promise<void>;
  dialog: DialogControl<string>;
}) {
  const [name, setName] = useState(initial);
  const { confirm } = useDialogs();

  return (
    <Dialog {...root}>
      <DialogContent>
        <DialogTitle>Rename</DialogTitle>
        <input aria-label="Name" value={name} onChange={(event) => setName(event.target.value)} />
        {error && <p role="alert">{error.message}</p>}
        <Button onClick={() => void confirm(text)}>Ask</Button>
        <Button
          onClick={() =>
            void run(async () => {
              await save(name);
              close(name);
            })
          }
        >
          {pending ? "Saving" : "Save"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function Opener({ start }: { start: (dialogs: Dialogs) => Promise<unknown> }) {
  const dialogs = useDialogs();

  return (
    <Button aria-expanded={dialogs.isOpen} onClick={() => void start(dialogs)}>
      Open
    </Button>
  );
}

/** A press does not focus this button, as in Safari. */
function SafariOpener() {
  const { confirm } = useDialogs();

  return (
    <Button onMouseDown={(event) => event.preventDefault()} onClick={() => void confirm(text)}>
      Open
    </Button>
  );
}

/** Renders a button that starts the given use of dialogs, and records what each use came to. */
async function openWith(start: (dialogs: Dialogs) => Promise<unknown>) {
  const result = vi.fn();
  const opener = <Opener start={async (dialogs) => result(await start(dialogs))} />;
  const { rerender } = render(<DialogScope>{opener}</DialogScope>);
  await userEvent.click(button("Open"));

  return { result, leave: () => rerender(<DialogScope>{undefined}</DialogScope>) };
}

const rename =
  (save: () => Promise<void> = async () => {}) =>
  async ({ open }: Dialogs) =>
    open(Rename, { initial: "Severity", save });

test(
  "a dialog resolves to its result and gives the focus back",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const { result } = await openWith(rename());
    const opener = page.getByRole("button", { name: "Open", includeHidden: true });
    await expect.element(opener).toHaveAttribute("aria-expanded", "true");
    await userEvent.fill(page.getByRole("textbox", { name: "Name" }), "Priority");
    await userEvent.click(button("Save"));

    await expect.element(dialog).not.toBeInTheDocument();
    expect(result.mock.calls).toEqual([["Priority"]]);
    await expect.element(opener).toHaveFocus();
    await expect.element(opener).toHaveAttribute("aria-expanded", "false");
  },
);

test(
  "the focus returns to a button that a press does not focus",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    render(
      <DialogScope>
        <SafariOpener />
      </DialogScope>,
    );

    await userEvent.click(button("Open"));
    await userEvent.click(button("Keep"));
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(button("Open")).toHaveFocus();
  },
);

test.each([
  ["Escape", async () => userEvent.keyboard("{Escape}")],
  ["the close button", async () => userEvent.click(button("Close"))],
])(
  "%s resolves to undefined and drops what was typed",
  { tags: [Features.UiKit, Browsers.Fine] },
  async (_, dismiss) => {
    const { result } = await openWith(rename());
    await userEvent.fill(page.getByRole("textbox", { name: "Name" }), "Priority");
    await dismiss();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(result.mock.calls).toEqual([[undefined]]);

    await userEvent.click(button("Open"));
    await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveValue("Severity");
  },
);

test("a second press on the opener opens nothing more", { tags: [Features.UiKit, Browsers.Fine] }, async () => {
  const { result } = await openWith(rename());
  const opener = page.getByRole("button", { name: "Open", includeHidden: true }).element() as HTMLElement;
  opener.click();
  await expect.poll(() => result.mock.calls).toEqual([[undefined]]);
  await expect.element(dialog).toBeVisible();
  await userEvent.click(button("Save"));

  await expect.element(dialog).not.toBeInTheDocument();
  expect(result.mock.calls).toEqual([[undefined], ["Severity"]]);
  await userEvent.click(button("Open"));
  await expect.element(dialog).toBeVisible();
});

test("running work happens once and cannot be dismissed", { tags: [Features.UiKit, Browsers.Fine] }, async () => {
  const work = Promise.withResolvers<void>();
  const save = vi.fn(async () => work.promise);
  const { result } = await openWith(rename(save));

  const press = button("Save").element() as HTMLElement;
  press.click();
  press.click();
  await expect.element(button("Saving")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await userEvent.click(button("Close"));

  await expect.element(dialog).toBeVisible();
  expect(save).toHaveBeenCalledOnce();
  expect(result).not.toHaveBeenCalled();

  work.resolve();
  await expect.element(dialog).not.toBeInTheDocument();
  expect(result.mock.calls).toEqual([["Severity"]]);
});

test(
  "a failure keeps the dialog and its entry, and the next run clears it",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const retry = Promise.withResolvers<void>();
    const save = vi.fn(async () => retry.promise).mockRejectedValueOnce(new Error("Name is taken."));
    await openWith(rename(save));
    await userEvent.fill(page.getByRole("textbox", { name: "Name" }), "Priority");
    await userEvent.click(button("Save"));

    await expect.element(page.getByRole("alert")).toHaveTextContent("Name is taken.");
    await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveValue("Priority");

    await userEvent.click(button("Save"));
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    retry.resolve();
    await expect.element(dialog).not.toBeInTheDocument();
  },
);

test("a dialog closes with the component that opened it", { tags: [Features.UiKit, Browsers.Fine] }, async () => {
  const { result, leave } = await openWith(rename());
  await expect.element(dialog).toBeVisible();
  leave();

  await expect.element(dialog).not.toBeInTheDocument();
  expect(result.mock.calls).toEqual([[undefined]]);
});

test("a dialog can ask before it goes on", { tags: [Features.UiKit, Browsers.Fine] }, async () => {
  await openWith(rename());
  await userEvent.click(button("Ask"));
  await expect.element(button("Keep")).toHaveFocus();
  expect(document.querySelectorAll("[data-slot$=overlay]")).toHaveLength(1);
  await userEvent.keyboard("{Escape}");

  await expect.element(question).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await userEvent.click(button("Ask"));
  await userEvent.click(button("Archive"));

  await expect.element(question).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
});

test.each([
  ["Archive", true],
  ["Keep", false],
])("%s answers a confirmation with %s", { tags: [Features.UiKit, Browsers.Fine] }, async (name, answer) => {
  const { result } = await openWith(async ({ confirm }) => confirm(text));

  await expect.element(question).toHaveAccessibleDescription("This cannot be undone.");
  // Fading text has less contrast.
  await expect.poll(() => question.element().getAnimations()).toEqual([]);
  const report = await axe.run(question.element(), { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] });

  expect(report.violations).toEqual([]);
  await userEvent.click(button(name));

  await expect.element(question).not.toBeInTheDocument();
  expect(result.mock.calls).toEqual([[answer]]);
});

test(
  "a confirmation waits for its work and shows why it failed",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const retry = Promise.withResolvers<void>();
    const onConfirm = vi.fn(async () => retry.promise).mockRejectedValueOnce(new Error("No connection."));

    const { result } = await openWith(async ({ confirm }) =>
      confirm({
        ...text,
        onConfirm,
        pendingLabel: "Archiving",
        failure: ({ message }) => ({ title: "Not archived", description: message }),
      }),
    );

    await userEvent.click(button("Archive"));
    await expect.element(page.getByRole("alert")).toHaveTextContent("Not archivedNo connection.");

    await userEvent.click(button("Archive"));
    await expect.element(button("Archiving")).toBeDisabled();
    await expect.element(button("Keep")).toBeDisabled();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();

    retry.resolve();
    await expect.element(question).not.toBeInTheDocument();
    expect(result.mock.calls).toEqual([[true]]);
  },
);

test("useDialogs says what is missing without a provider", { tags: [Features.UiKit, Browsers.Fine] }, () => {
  const silent = vi.spyOn(console, "error").mockImplementation(() => {});

  expect(() => render(<Opener start={async () => {}} />)).toThrow("DialogProvider");
  silent.mockRestore();
});

/** A press does not focus a button in Safari. */
const keepUnfocused = (event: { preventDefault: () => void }) => event.preventDefault();

function Openers() {
  return (
    <>
      <Dialog>
        <DialogTrigger render={<Button onMouseDown={keepUnfocused} />}>Open dialog</DialogTrigger>
        <DialogContent>
          <DialogTitle>Details</DialogTitle>
        </DialogContent>
      </Dialog>
      <Sheet>
        <SheetTrigger render={<Button onMouseDown={keepUnfocused} />}>Open sheet</SheetTrigger>
        <SheetContent>
          <SheetTitle>Panel</SheetTitle>
        </SheetContent>
      </Sheet>
      <Popover>
        <PopoverTrigger render={<Button onMouseDown={keepUnfocused} />}>Open popover</PopoverTrigger>
        <PopoverContent aria-label="Options">
          <input aria-label="Option" />
        </PopoverContent>
      </Popover>
    </>
  );
}

test.each([
  ["Open dialog", "Details", async () => userEvent.click(button("Close"))],
  ["Open sheet", "Panel", async () => userEvent.click(button("Close"))],
  // A popover of the shared components is closed by a second tap on the button that opened it.
  ["Open popover", "Options", async () => userEvent.click(button("Open popover"))],
])(
  "%s: closing by a tap gives the focus back, though the press did not focus the button",
  { tags: [Features.UiKit, Browsers.Touch], meta: { testcase: ["GENERAL-TC-0102:iCMaWW70"] } },
  async (opener, name, close) => {
    render(<Openers />);
    const trigger = page.getByRole("button", { name: opener });
    await userEvent.click(trigger);
    const opened = page.getByRole("dialog", { name });
    await expect.element(opened).toBeVisible();

    await close();

    await expect.element(opened).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  },
);

test(
  "a confirmation answered by a tap gives the focus back, though the press did not focus the button",
  { tags: [Features.UiKit, Browsers.Touch], meta: { testcase: ["GENERAL-TC-0102:iCMaWW70"] } },
  async () => {
    render(
      <DialogScope>
        <SafariOpener />
      </DialogScope>,
    );

    await userEvent.click(button("Open"));
    await expect.element(question).toBeVisible();

    await userEvent.click(button("Keep"));

    await expect.element(question).not.toBeInTheDocument();
    await expect.element(button("Open")).toHaveFocus();
  },
);
