import { useForm } from "@tanstack/react-form";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { Form } from "./Form.tsx";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

function Editor({ send }: { send: (name: string) => Promise<void> }) {
  const form = useForm({ defaultValues: { name: "Ada" }, onSubmit: ({ value }) => send(value.name) });

  return (
    <Form form={form} aria-label="Editor">
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(submitting) => <p role="status">{submitting ? "Saving" : "Ready"}</p>}
      </form.Subscribe>
    </Form>
  );
}

test(
  "a second submission is ignored until the first one has settled",
  { tags: [Features.People, Features.Platform, Browsers.Fine], meta: { testcase: ["PEOPLE-TC-0007:NwovASty"] } },
  async () => {
    const answers: (() => void)[] = [];
    const send = vi.fn(() => new Promise<void>((resolve) => void answers.push(resolve)));
    render(<Editor send={send} />);
    const element = page.getByRole("form", { name: "Editor" }).element() as HTMLFormElement;

    element.requestSubmit();
    element.requestSubmit();
    await expect.element(page.getByText("Saving")).toBeVisible();
    element.requestSubmit();
    answers[0]?.();
    await expect.element(page.getByText("Ready")).toBeVisible();
    expect(send.mock.calls).toEqual([["Ada"]]);

    element.requestSubmit();
    await expect.poll(() => send.mock.calls.length).toBe(2);
  },
);
