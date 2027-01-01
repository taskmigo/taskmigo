import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import { useDestinations } from "./use-destinations.ts";
import { Browsers, Features } from "../../../../../../test/tags";

vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

afterEach(cleanup);

function Destinations() {
  const { items } = useDestinations();

  return <p>{items?.map(({ label }) => label).join(" ")}</p>;
}

test(
  "Directory is in the navigation only when UI Statements show it",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: {
      requirement: ["WORKSPACE-UI-0013", "AUTHORIZATION-BR-0039"],
      testcase: ["WORKSPACE-TC-0354:RtJI7gtR"],
    },
  },
  async () => {
    render(
      <DecidedUi>
        <Destinations />
      </DecidedUi>,
    );

    await expect.element(page.getByText("organizationDirectory", { exact: false })).toBeVisible();
    cleanup();

    render(
      <DecidedUi denied={["organization-directory.page"]}>
        <Destinations />
      </DecidedUi>,
    );

    await expect.element(page.getByText("organizationPeople", { exact: false })).toBeVisible();
    await expect.element(page.getByText("organizationDirectory", { exact: false })).not.toBeInTheDocument();
  },
);
