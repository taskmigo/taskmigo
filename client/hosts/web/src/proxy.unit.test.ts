import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { InvalidSessionError, SessionRenewalError } from "@taskmigo/auth";
import { proxy } from "./proxy";
import { Features } from "../../../test/tags";

const auth = vi.hoisted(() => ({
  manager: { authorize: vi.fn() },
  sessions: { read: vi.fn() },
  isActive: vi.fn(),
}));

vi.mock("#/internal/server/auth/index.ts", async () => ({ ...(await import("@taskmigo/auth")), getAuth: () => auth }));
vi.mock("@taskmigo/config/server", () => ({ getConfig: () => ({ appUrl: new URL("https://app.example") }) }));

const session = { user: { id: "me" }, expiresAt: 1, authorizationState: "sealed" };
const request = new NextRequest("http://internal/work/tickets?q=a%20b");

beforeEach(() => {
  auth.sessions.read.mockReturnValue("login");
  auth.manager.authorize.mockResolvedValue({ session, accessToken: "token" });
  auth.isActive.mockResolvedValue(true);
});

test.each(["missing", "expired", "revoked"])(
  "redirects %s credentials before rendering",
  { tags: [Features.Authentication, Features.Platform], meta: { testcase: ["WORKSPACE-TC-0102:QK6NX3dC"] } },
  async (state) => {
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
  },
);

test(
  "allows an active session without writing cookies",
  { tags: [Features.Authentication, Features.Platform] },
  async () => {
    const response = await proxy(request);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.cookies.getAll()).toEqual([]);
    expect(auth.manager.authorize).toHaveBeenCalledWith("login");
    expect(auth.isActive).toHaveBeenCalledWith("token");
  },
);

test(
  "reports a temporary introspection failure as retryable",
  { tags: [Features.Authentication, Features.Platform] },
  async () => {
    auth.isActive.mockRejectedValueOnce(new Error("outage"));
    const response = await proxy(request);
    expect(response.status).toBe(503);
    expect(response.headers.has("location")).toBe(false);
  },
);

test(
  "[#594] keeps the user signed in when a peer rotated the grant before introspection",
  { tags: [Features.Authentication, Features.Platform] },
  async () => {
    auth.manager.authorize
      .mockResolvedValueOnce({ session, accessToken: "retired" })
      .mockResolvedValueOnce({ session, accessToken: "successor" });

    auth.isActive.mockImplementation(async (token: string) => token === "successor");

    const response = await proxy(request);

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(auth.isActive.mock.calls).toEqual([["retired"], ["successor"]]);
  },
);

test(
  "returns a retryable response on temporary renewal failure",
  { tags: [Features.Authentication, Features.Platform] },
  async () => {
    auth.manager.authorize.mockRejectedValue(new SessionRenewalError("offline"));
    const response = await proxy(request);
    expect(response.status).toBe(503);
    expect(response.headers.has("location")).toBe(false);
    expect(response.cookies.getAll()).toEqual([]);
  },
);

test(
  "leaves Home accessible with stale credentials",
  { tags: [Features.Authentication, Features.Platform] },
  async () => {
    auth.isActive.mockResolvedValue(false);
    const response = await proxy(new NextRequest("https://app.example/"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  },
);

test.each(["next-router-prefetch", "purpose", "sec-purpose"])(
  "skips speculative %s requests",
  { tags: [Features.Authentication, Features.Platform] },
  async (name) => {
    const response = await proxy(new NextRequest(request.url, { headers: { [name]: "prefetch" } }));
    expect(response.status).toBe(204);
    expect(auth.manager.authorize).not.toHaveBeenCalled();
  },
);

test(
  "keeps route filters but removes internal flight parameters on sign-in",
  { tags: [Features.Authentication, Features.Platform] },
  async () => {
    auth.sessions.read.mockImplementation(() => {});

    const response = await proxy(
      new NextRequest("https://app.example/work/tickets?q=a%20b&_rsc=abc&state=open", { headers: { rsc: "1" } }),
    );

    expect(response.headers.get("location")).toBe(
      "https://app.example/api/auth/login?returnTo=%2Fwork%2Ftickets%3Fq%3Da%2520b%26state%3Dopen",
    );
  },
);
