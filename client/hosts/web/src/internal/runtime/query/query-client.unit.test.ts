import { onlineManager } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { createAppQueryClient } from "./query-client";
import { Features } from "../../../../../../test/tags";

const send = async (_input?: unknown) => "sent";

describe("Application query client", { tags: [Features.Authentication, Features.Platform] }, () => {
  it("does not share cached data between application instances", () => {
    const previous = createAppQueryClient();
    const next = createAppQueryClient();
    previous.setQueryData(["ticket-fields"], [{ id: "private-field" }]);

    expect(previous.getQueryData(["ticket-fields"])).toEqual([{ id: "private-field" }]);
    expect(next.getQueryData(["ticket-fields"])).toBeUndefined();
    previous.clear();
    next.clear();
  });

  it("clears all cached queries at sign-out", { meta: { testcase: ["WORKSPACE-TC-0016:jyzOAym6"] } }, () => {
    const client = createAppQueryClient();
    client.setQueryData(["ticket-fields"], [{ id: "private-field" }]);
    client.setQueryData(["account"], { name: "Previous user" });
    client.clear();

    expect(client.getQueryCache().getAll()).toEqual([]);
  });

  it("reports failed queries and mutations through the same cache-level handler", async () => {
    const onError = vi.fn();
    const client = createAppQueryClient(onError);
    const error = new SdkRequestError(401);
    const fail = (_input?: unknown) => Promise.reject(error);

    await expect(client.query({ queryKey: ["private"], queryFn: fail })).rejects.toBe(error);
    await expect(client.getMutationCache().build(client, { mutationFn: fail }).execute({})).rejects.toBe(error);
    expect(onError).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenNthCalledWith(1, error, client);
    expect(onError).toHaveBeenNthCalledWith(2, error, client);
    client.clear();
  });

  it("does not retry requests automatically", () => {
    const client = createAppQueryClient();

    expect(client.getDefaultOptions().queries?.retry).toBe(false);
    expect(client.getDefaultOptions().mutations?.retry).toBe(false);
    client.clear();
  });

  it("does not hold a save back until the connection returns", async () => {
    const client = createAppQueryClient();
    onlineManager.setOnline(false);

    try {
      await expect(client.getMutationCache().build(client, { mutationFn: send }).execute({})).resolves.toBe("sent");
    } finally {
      onlineManager.setOnline(true);
      client.clear();
    }
  });
});
