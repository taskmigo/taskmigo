import { createClient } from "@taskmigo/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectKernel } from "#/index.ts";
import { Features } from "../../../../../test/tags";

const cleanups: (() => void)[] = [];
const id = "0198b1c2-0000-7000-8000-000000000001";

const accessScope = {
  organizationId: "0198b1c2-0000-7000-8000-000000000002",
  projectId: "0198b1c2-0000-7000-8000-000000000003",
};

const page = { page: 1, pageSize: 20 };
const none = { assigned: [], inherited: [] };
const grants = { userId: id, groups: none, roles: { ...none, assigned: [{ id, code: "reader", displayName: "R" }] } };

beforeEach(() => vi.stubGlobal("location", new URL("https://taskmigo.test")));

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

/** A connected SDK whose backend answers every request alike and records what it was sent. */
function open(data: unknown) {
  const requests: string[] = [];
  const bodies: unknown[] = [];

  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) => {
      if (!(input instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      const url = new URL(input.url);
      requests.push(`${input.method} ${url.pathname.replace("/api/bff/v0", "")}${url.search}`);
      const body = await input.text();
      if (body) {
        bodies.push(JSON.parse(body));
      }

      return Response.json({ success: true, data, meta: {} });
    }),
  );

  const kernel = connectKernel();
  const client = createClient(kernel.port);
  cleanups.push(client.close, kernel.close);

  return { sdk: client.sdk, requests, bodies };
}

describe(
  "Access scope selection",
  { tags: [Features.Access], meta: { requirement: ["AUTHORIZATION-FR-0018"] } },
  () => {
    const inProject = `organizationId=${accessScope.organizationId}&projectId=${accessScope.projectId}`;

    it("selects the Project beside the page and the filter of a list", async () => {
      const { sdk, requests } = open([]);

      await sdk.roles.list({ ...page, accessScope });
      await sdk.groups.list({ ...page, search: "a", accessScope });
      await sdk.statements.list({ ...page, accessScope: { organizationId: accessScope.organizationId } });

      expect(requests).toEqual([
        `GET /roles?page=1&pageSize=20&${inProject}`,
        expect.stringMatching(new RegExp(String.raw`^GET /groups\?page=1&pageSize=20&${inProject}&filterBy=.+$`, "u")),
        `GET /statements?page=1&pageSize=20&organizationId=${accessScope.organizationId}`,
      ]);
    });

    it("selects the Project for one Role or Group and never sends the selection as a value", async () => {
      const { sdk, requests, bodies } = open({ id });

      for (const resource of ["roles", "groups"] as const) {
        await sdk[resource].create({ code: "reader", displayName: "Reader", accessScope });
        await sdk[resource].update({ id, displayName: "Renamed", accessScope });
        await sdk[resource].delete({ id, accessScope });
        await sdk[resource].delete({ id });
      }

      expect(requests).toEqual(
        ["roles", "groups"].flatMap((resource) => [
          `POST /${resource}?${inProject}`,
          `PATCH /${resource}/${id}?${inProject}`,
          `DELETE /${resource}/${id}?${inProject}`,
          `DELETE /${resource}/${id}`,
        ]),
      );

      const sent = [{ code: "reader", displayName: "Reader" }, { displayName: "Renamed" }];

      expect(bodies).toEqual([...sent, ...sent]);
    });

    it("lists who has something in the Project, by name or for one person", async () => {
      const { sdk, requests } = open([{ userId: id, username: "ada", displayName: "Ada", groups: [], roles: [] }]);

      await expect(sdk.grants.list({ ...page, search: ' a" ', accessScope })).resolves.toMatchObject({
        ok: true,
        value: { data: [{ userId: id }] },
      });

      await sdk.grants.list({ ...page, userId: id, accessScope });

      const filters = requests.map((request) => new URL(request.replace("GET ", "https://t")).searchParams);

      expect(filters.map((query) => query.get("filterBy"))).toEqual([
        String.raw`contains(object.username, "a\"") || contains(object.firstName, "a\"") || contains(object.lastName, "a\"")`,
        `object.id == "${id}"`,
      ]);

      for (const query of filters) {
        expect(query.toString()).toContain(inProject);
      }
    });

    it("reads and replaces what a person has in the Project", async () => {
      const { sdk, requests, bodies } = open(grants);

      await expect(sdk.grants.get({ userId: id, accessScope })).resolves.toMatchObject({
        ok: true,
        value: { data: grants },
      });

      await sdk.grants.update({ userId: id, accessScope, roleIds: [id] });

      expect(requests).toEqual([`GET /grants/users/${id}?${inProject}`, `PATCH /grants/users/${id}?${inProject}`]);
      expect(bodies).toEqual([{ roleIds: [id] }]);
    });
  },
);
