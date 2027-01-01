import { QueryClient } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { recoverExpiredSession } from "./session-recovery";
import { Features } from "../../../../../../test/tags";

test(
  "session expiry clears cached data before a document sign-in navigation",
  { tags: [Features.Authentication] },
  () => {
    const client = new QueryClient();
    client.setQueryData(["private"], "previous account");

    const close = vi.fn();

    const navigate = vi.fn(() => {
      expect(close).toHaveBeenCalledOnce();
      expect(client.getQueryCache().getAll()).toEqual([]);
    });

    expect(recoverExpiredSession(new SdkRequestError(401), client, "/org/default/tickets", navigate, close)).toBe(true);
    expect(navigate).toHaveBeenCalledExactlyOnceWith("/api/auth/login?returnTo=%2Forg%2Fdefault%2Ftickets");
  },
);

test("ordinary failures retain cached data and do not redirect", { tags: [Features.Authentication] }, () => {
  const client = new QueryClient();
  client.setQueryData(["private"], "current account");
  const navigate = vi.fn();

  expect(recoverExpiredSession(new SdkRequestError(403), client, "/org/default/tickets", navigate)).toBe(false);
  expect(recoverExpiredSession(new Error("offline"), client, "/org/default/tickets", navigate)).toBe(false);
  expect(client.getQueryData(["private"])).toBe("current account");
  expect(navigate).not.toHaveBeenCalled();
  client.clear();
});

test("an SDK 401 result becomes the same status-bearing session failure", { tags: [Features.Authentication] }, () => {
  const client = new QueryClient();
  const navigate = vi.fn();
  const close = vi.fn();

  client.setQueryData(["private"], "previous account");
  expect.assertions(4);
  try {
    unwrapSdkResult({ ok: false, status: 401 });
  } catch (error) {
    expect(recoverExpiredSession(error, client, "/org/default/tickets", navigate, close)).toBe(true);
    expect(close).toHaveBeenCalledOnce();
    expect(client.getQueryCache().getAll()).toEqual([]);
    expect(navigate).toHaveBeenCalledOnce();
  }
});

test(
  "concurrent expired operations recover only once for each query client",
  { tags: [Features.Authentication] },
  () => {
    const client = new QueryClient();
    const close = vi.fn();
    const navigate = vi.fn();

    expect(recoverExpiredSession(new SdkRequestError(401), client, "/org/default/tickets", navigate, close)).toBe(true);
    expect(recoverExpiredSession(new SdkRequestError(401), client, "/org/default/tickets", navigate, close)).toBe(true);
    expect(close).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledOnce();
  },
);
