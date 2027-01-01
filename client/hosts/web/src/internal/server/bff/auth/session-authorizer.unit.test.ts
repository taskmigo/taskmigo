import { InvalidSessionError, SessionRenewalError } from "#/internal/server/auth/index.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

import { BrowserApiAuthorizationUnavailableError } from "../proxy";
import { SessionBrowserApiAuthorizer } from "./session-authorizer";
import { Features } from "../../../../../../../test/tags";

const manager = { authorize: vi.fn() };
const sessions = { read: vi.fn() };

function request(): NextRequest {
  return new NextRequest("https://app.example/api/bff/v0/users");
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("SessionBrowserApiAuthorizer", { tags: [Features.Authentication, Features.Platform] }, () => {
  test("returns no authorization when the browser session is missing", async () => {
    const authorizer = new SessionBrowserApiAuthorizer(manager, sessions);

    await expect(authorizer.authorize(request())).resolves.toBeUndefined();
    expect(manager.authorize).not.toHaveBeenCalled();
  });

  test("returns no authorization when renewal proves the session is invalid", async () => {
    sessions.read.mockReturnValue("login");
    manager.authorize.mockRejectedValueOnce(new InvalidSessionError("refresh token expired"));
    const authorizer = new SessionBrowserApiAuthorizer(manager, sessions);

    await expect(authorizer.authorize(request())).resolves.toBeUndefined();
  });

  test("reports transient renewal failure without invalidating the session", async () => {
    sessions.read.mockReturnValue("login");
    manager.authorize.mockRejectedValueOnce(new SessionRenewalError("provider unavailable"));
    const authorizer = new SessionBrowserApiAuthorizer(manager, sessions);

    await expect(authorizer.authorize(request())).rejects.toBeInstanceOf(BrowserApiAuthorizationUnavailableError);
  });

  test("authorizes with the access token of the referenced login", async () => {
    sessions.read.mockReturnValue("login");
    manager.authorize.mockResolvedValue({ accessToken: "access-token" });
    const authorizer = new SessionBrowserApiAuthorizer(manager, sessions);

    await expect(authorizer.authorize(request())).resolves.toEqual({ accessToken: "access-token" });
    expect(manager.authorize).toHaveBeenCalledWith("login");
  });
});
