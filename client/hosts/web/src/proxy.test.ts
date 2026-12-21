import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { InvalidSessionError, SessionRenewalError } from "@taskmigo/auth";
import { proxy } from "./proxy";

const auth = vi.hoisted(() => ({
  manager: { authorize: vi.fn() },
  sessions: { read: vi.fn(), renew: vi.fn() },
  isActive: vi.fn(),
}));

vi.mock("#/internal/server/auth/index.ts", async () => ({ ...(await import("@taskmigo/auth")), getAuth: () => auth }));
vi.mock("@taskmigo/config/server", () => ({ getConfig: () => ({ appUrl: new URL("https://app.example") }) }));

const session = { user: { id: "me" }, expiresAt: 1, authorizationState: "sealed" };
const request = new NextRequest("http://internal/work/tickets?q=a%20b");

beforeEach(() => {
  vi.clearAllMocks();
  auth.sessions.read.mockReturnValue(session);
  auth.manager.authorize.mockResolvedValue({ session, accessToken: "token" });
  auth.isActive.mockResolvedValue(true);
});

test.each(["missing", "expired", "revoked"])("redirects %s credentials before rendering", async (state) => {
  if (state === "missing") {
    auth.sessions.read.mockImplementation(() => {});
  }
  if (state === "expired") {
    auth.manager.authorize.mockRejectedValue(new InvalidSessionError("expired"));
  }
  if (state === "revoked") {
    auth.isActive.mockResolvedValue(false);
  }
  const response = await proxy(request);
  expect(response.status).toBe(303);

  expect(response.headers.get("location")).toBe(
    "https://app.example/api/auth/login?returnTo=%2Fwork%2Ftickets%3Fq%3Da%2520b",
  );

  expect(await response.text()).toBe("");
  expect(response.cookies.getAll()).toEqual([]);
  expect(auth.isActive).toHaveBeenCalledTimes(state === "revoked" ? 1 : 0);
});

test("allows an active session without cookie churn", async () => {
  const response = await proxy(request);
  expect(response.headers.get("x-middleware-next")).toBe("1");
  expect(auth.sessions.renew).not.toHaveBeenCalled();
  expect(auth.isActive).toHaveBeenCalledWith("token");
});

test("checks the new token and persists renewal even on temporary introspection failure", async () => {
  const current = { ...session, expiresAt: 2 };
  auth.manager.authorize.mockResolvedValue({ session: current, accessToken: "new" });
  auth.isActive.mockRejectedValueOnce(new Error("outage"));
  for (const status of [503, 200]) {
    const response = await proxy(request);
    expect(response.status).toBe(status);
    expect(auth.isActive).toHaveBeenCalledWith("new");
    expect(auth.sessions.renew).toHaveBeenCalledWith(response.cookies, request.cookies, current);
  }
});

test("returns a retryable response on temporary renewal failure", async () => {
  auth.manager.authorize.mockRejectedValue(new SessionRenewalError("offline"));
  const response = await proxy(request);
  expect(response.status).toBe(503);
  expect(response.headers.has("location")).toBe(false);
  expect(response.cookies.getAll()).toEqual([]);
});

test("leaves Home accessible with stale credentials", async () => {
  auth.isActive.mockResolvedValue(false);
  const response = await proxy(new NextRequest("https://app.example/"));
  expect(response.headers.get("x-middleware-next")).toBe("1");
});

test.each(["next-router-prefetch", "purpose", "sec-purpose"])("skips speculative %s requests", async (name) => {
  const response = await proxy(new NextRequest(request.url, { headers: { [name]: "prefetch" } }));
  expect(response.status).toBe(204);
  expect(auth.manager.authorize).not.toHaveBeenCalled();
});

test("keeps route filters but removes internal flight parameters on sign-in", async () => {
  auth.sessions.read.mockImplementation(() => {});

  const response = await proxy(
    new NextRequest("https://app.example/work/tickets?q=a%20b&_rsc=abc&state=open", { headers: { rsc: "1" } }),
  );

  expect(response.headers.get("location")).toBe(
    "https://app.example/api/auth/login?returnTo=%2Fwork%2Ftickets%3Fq%3Da%2520b%26state%3Dopen",
  );
});
