import { beforeEach, describe, expect, test, vi } from "vitest";

import { requirePageSession } from "./page-session.ts";
import { returnToHeader } from "#/internal/shared/auth-navigation.ts";
import { Features } from "../../../../../../test/tags";

const { getSession, SessionRenewalError } = vi.hoisted(() => ({
  getSession: vi.fn(),
  SessionRenewalError: class extends Error {},
}));

vi.mock("server-only", () => ({}));
vi.mock("./index", () => ({ getSession, SessionRenewalError }));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ [returnToHeader]: "/org/default/tickets?source=link" }),
}));

describe("requirePageSession", { tags: [Features.Authentication] }, () => {
  beforeEach(() => getSession.mockReset());

  test("returns the session", async () => {
    const session = { user: { name: "Developer" } };
    getSession.mockResolvedValueOnce(session);

    await expect(requirePageSession()).resolves.toBe(session);
  });

  test("sends a visitor without a session to the sign-in", async () => {
    await expect(requirePageSession()).rejects.toMatchObject({ digest: expect.stringContaining("/api/auth/login") });
  });

  test("requests the page again when the session store fails after the proxy let the request pass", async () => {
    getSession.mockRejectedValueOnce(new SessionRenewalError());

    await expect(requirePageSession()).rejects.toMatchObject({
      digest: expect.stringContaining(";/org/default/tickets?source=link;"),
    });
  });
});
