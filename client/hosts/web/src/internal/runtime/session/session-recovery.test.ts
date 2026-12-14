import { QueryClient } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { WorkspaceRequestError } from "#/internal/shared/resources/workspace-api.ts";
import { recoverExpiredSession } from "./session-recovery";

test("session expiry clears cached data before a document sign-in navigation", () => {
  const client = new QueryClient();
  client.setQueryData(["private"], "previous account");

  const close = vi.fn();

  const navigate = vi.fn(() => {
    expect(close).toHaveBeenCalledOnce();
    expect(client.getQueryCache().getAll()).toEqual([]);
  });

  expect(recoverExpiredSession(new WorkspaceRequestError(401), client, "/work/tickets", navigate, close)).toBe(true);
  expect(navigate).toHaveBeenCalledExactlyOnceWith("/api/auth/login?returnTo=%2Fwork%2Ftickets");
});

test("ordinary failures retain cached data and do not redirect", () => {
  const client = new QueryClient();
  client.setQueryData(["private"], "current account");
  const navigate = vi.fn();

  expect(recoverExpiredSession(new WorkspaceRequestError(403), client, "/work/tickets", navigate)).toBe(false);
  expect(recoverExpiredSession(new Error("offline"), client, "/work/tickets", navigate)).toBe(false);
  expect(client.getQueryData(["private"])).toBe("current account");
  expect(navigate).not.toHaveBeenCalled();
  client.clear();
});
