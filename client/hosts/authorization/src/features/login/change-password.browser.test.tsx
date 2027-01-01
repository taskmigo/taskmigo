import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { LoginScreen } from "./LoginScreen";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

const meta = { requirement: ["AUTHENTICATION-UI-0002"] };
const newPassword = page.getByLabelText("New password");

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
  { tags: [Features.Authentication, Browsers.Fine], meta: { ...meta, testcase: ["WORKSPACE-TC-0019:WXcxz0vR"] } },
  async () => {
    open(true);
    expect(asksToLeave()).toBe(false);

    await userEvent.fill(newPassword, "a long passphrase");
    expect(asksToLeave()).toBe(true);

    await userEvent.clear(newPassword);
    expect(asksToLeave()).toBe(false);
  },
);

test(
  "sending the form or returning to sign in is not questioned",
  { tags: [Features.Authentication, Browsers.Fine], meta },
  async () => {
    open(true);
    await userEvent.fill(newPassword, "a long passphrase");
    await userEvent.click(page.getByRole("link", { name: "Return to sign in" }));
    expect(asksToLeave()).toBe(false);

    await userEvent.fill(page.getByLabelText("Confirm new password"), "a long passphrase");
    expect(asksToLeave()).toBe(true);
    await userEvent.click(page.getByRole("button", { name: "Change password" }));
    expect(asksToLeave()).toBe(false);
  },
);

test("signing in is never questioned", { tags: [Features.Authentication, Browsers.Fine], meta }, async () => {
  open(false);
  await userEvent.fill(page.getByLabelText("Username"), "ada.lovelace");
  expect(asksToLeave()).toBe(false);
});

test(
  "with touch on a narrow screen, the username, the password and Sign in are tall enough to tap",
  {
    tags: [Features.Authentication, Browsers.Touch],
    meta: { requirement: ["AUTHENTICATION-UI-0001"], testcase: ["AUTHENTICATION-TC-0001:sx9rwykU"] },
  },
  async () => {
    const { innerWidth, innerHeight } = globalThis;
    onTestFinished(() => page.viewport(innerWidth, innerHeight));
    await page.viewport(390, 844);
    open(false);
    const signIn = page.getByRole("button", { name: "Sign in" });
    await expect.element(signIn).toBeVisible();

    const controls = [
      page.getByLabelText("Username", { exact: true }),
      page.getByLabelText("Password", { exact: true }),
      signIn,
    ];

    for (const control of controls) {
      expect(control.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
    }
  },
);
