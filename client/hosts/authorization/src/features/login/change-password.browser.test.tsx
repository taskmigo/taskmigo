// @module-tag feature/authentication

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { LoginScreen } from "./LoginScreen";

afterEach(cleanup);

const meta = { requirement: ["AUTHENTICATION-UI-0002"] };
const newPassword = page.getByLabelText("New password", { exact: true });

/** Whether the browser would ask before it leaves the page. */
function asksToLeave() {
  const event = new Event("beforeunload", { cancelable: true });
  globalThis.dispatchEvent(event);

  return event.defaultPrevented;
}

function open(passwordChange: boolean) {
  render(<LoginScreen loginFailed={false} passwordChanged={false} passwordChange={passwordChange} />);
  // Keep the test page open when the form is sent or the link is followed.
  for (const type of ["submit", "click"]) {
    document.querySelector("main")?.parentElement?.addEventListener(type, (event) => {
      if (type === "submit" || event.target instanceof HTMLAnchorElement) {
        event.preventDefault();
      }
    });
  }
}

test(
  "the browser asks before an entered new password is lost",
  { meta: { ...meta, testcase: ["WORKSPACE-TC-0019:WXcxz0vR"] } },
  async () => {
    open(true);
    expect(asksToLeave()).toBe(false);

    await userEvent.fill(newPassword, "a long passphrase");
    expect(asksToLeave()).toBe(true);

    await userEvent.clear(newPassword);
    expect(asksToLeave()).toBe(false);
  },
);

test("sending the form or returning to sign in is not questioned", { meta }, async () => {
  open(true);
  await userEvent.fill(newPassword, "a long passphrase");
  await userEvent.click(page.getByRole("link", { name: "Return to sign in" }));
  expect(asksToLeave()).toBe(false);

  await userEvent.fill(page.getByLabelText("Confirm new password"), "a long passphrase");
  expect(asksToLeave()).toBe(true);
  await userEvent.click(page.getByRole("button", { name: "Change password" }));
  expect(asksToLeave()).toBe(false);
});

test("signing in is never questioned", { meta }, async () => {
  open(false);
  await userEvent.fill(page.getByLabelText("Username"), "ada.lovelace");
  expect(asksToLeave()).toBe(false);
});
