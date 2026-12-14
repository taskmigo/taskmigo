import { describe, expect, it } from "vitest";
import { createAppQueryClient } from "./query-client";

describe("Application query client", () => {
  it("does not share cached data between application instances", () => {
    const previous = createAppQueryClient();
    const next = createAppQueryClient();
    previous.setQueryData(["ticket-fields"], [{ id: "private-field" }]);

    expect(previous.getQueryData(["ticket-fields"])).toEqual([{ id: "private-field" }]);
    expect(next.getQueryData(["ticket-fields"])).toBeUndefined();
    previous.clear();
    next.clear();
  });

  it("clears all cached queries at sign-out", () => {
    const client = createAppQueryClient();
    client.setQueryData(["ticket-fields"], [{ id: "private-field" }]);
    client.setQueryData(["account"], { name: "Previous user" });
    client.clear();

    expect(client.getQueryCache().getAll()).toEqual([]);
  });

  it("does not retry requests automatically", () => {
    const client = createAppQueryClient();

    expect(client.getDefaultOptions().queries?.retry).toBe(false);
    expect(client.getDefaultOptions().mutations?.retry).toBe(false);
    client.clear();
  });
});
