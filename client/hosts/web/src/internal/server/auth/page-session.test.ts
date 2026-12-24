import { beforeEach, describe, expect, test, vi } from "vitest";

import { requirePageSession } from "./page-session.ts";
import { returnToHeader } from "#/internal/shared/auth-navigation.ts";

const { getSession, requestHeaders, SessionRenewalError } = vi.hoisted(() => ({
  requestHeaders: vi.fn(),
  getSession: vi.fn(),
  SessionRenewalError: class extends Error {},
}));

vi.mock("server-only", () => ({}));
vi.mock("./index", () => ({ getSession, SessionRenewalError }));
vi.mock("next/headers", () => ({ headers: requestHeaders }));

describe("requirePageSession", () => {
  beforeEach(() => {
    getSession.mockReset();
    requestHeaders.mockReset().mockResolvedValue(new Headers({ [returnToHeader]: "/account?tab=language" }));
  });

  test("returns the session", async () => {
    const session = { user: { name: "Developer" } };
    getSession.mockResolvedValueOnce(session);

    await expect(requirePageSession()).resolves.toBe(session);
  });

  test("sends a visitor without a session to the sign-in", async () => {
    await expect(requirePageSession()).rejects.toMatchObject({ digest: expect.stringContaining("/api/auth/login") });
  });

  test("answers not found, without a sign-in, for an address that the proxy does not know", async () => {
    requestHeaders.mockResolvedValue(new Headers());

    await expect(requirePageSession()).rejects.toMatchObject({ digest: expect.stringContaining("404") });
    expect(getSession).not.toHaveBeenCalled();
  });

  test("requests the page again when the session store fails after the proxy let the request pass", async () => {
    getSession.mockRejectedValueOnce(new SessionRenewalError());

    await expect(requirePageSession()).rejects.toMatchObject({
      digest: expect.stringContaining(";/account?tab=language;"),
    });
  });
});
