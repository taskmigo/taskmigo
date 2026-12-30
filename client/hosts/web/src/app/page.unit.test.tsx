// @module-tag feature/general
// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { englishTranslator } from "#/test/intl.ts";
import Home from "./page";

vi.mock("next-intl/server", () => ({ getTranslations: (namespace: string) => englishTranslator(namespace) }));
vi.mock("#/internal/server/auth/index.ts", () => ({ getSession: vi.fn(() => Promise.resolve()) }));

test("renders the signed-out Taskmigo home page", async () => {
  render(await Home());
  expect(screen.getByRole("heading", { name: "Work, made clear." })).toBeDefined();

  expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe(
    "/api/auth/login?returnTo=%2Foverview",
  );

  expect(screen.getByRole("link", { name: "Open workspace" }).getAttribute("href")).toBe(
    "/api/auth/login?returnTo=%2Foverview",
  );
});
