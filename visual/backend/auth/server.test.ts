import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { createNetworkLog } from "./network-log.ts";
import { renderContext } from "./server.ts";

test("renders only server-owned context into the actual production HTML shell", () => {
  const html = readFileSync(new URL("../../../client/hosts/authorization/index.html", import.meta.url), "utf8");
  for (const failed of [false, true]) {
    const rendered = renderContext(html, "synthetic-interaction", failed);
    assert.match(rendered, /name="_csrf" content="synthetic-interaction"/);
    assert.match(rendered, /name="_csrf_parameter" content="_csrf"/);
    assert.match(rendered, new RegExp('data-login-failed="' + failed + '"'));
    assert.equal(
      rendered
        .replace('content="synthetic-interaction"', 'th:content="${loginCsrf.token}"')
        .replace('content="_csrf"', 'th:content="${loginCsrf.parameterName}"')
        .replace(
          'data-login-failed="' + failed + '" data-password-change="false" data-password-changed="false"',
          'th:attr="data-login-failed=${loginFailed},data-password-change=${passwordChange},data-password-changed=${passwordChanged}"',
        ),
      html,
    );
  }
  assert.match(renderContext(html, "synthetic-interaction", false, true), /data-password-change="true"/);
  assert.throws(() => renderContext(html, "<script>", false), /Invalid fixture interaction identifier/);
  assert.throws(() => renderContext("", "synthetic-interaction", false), /Missing server context marker/);
});

test("synthetic network log correlates unredacted HTTP request and response headers", async () => {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-oidc-network-"));
  const path = join(root, "pass", "oidc.jsonl");
  const log = createNetworkLog(path);
  const server = createServer((request, response) => {
    log(request, response, () => {
      response.statusCode = 302;
      response.setHeader("location", "/callback?state=synthetic-state");
      response.setHeader("set-cookie", ["fixture=synthetic-cookie; HttpOnly"]);
      response.end();
    });
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const result = await fetch(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/auth?state=synthetic-state`,
      {
        headers: { authorization: "Basic synthetic-only", cookie: "fixture=original" },
        redirect: "manual",
      },
    );
    await result.text();
    const events = readFileSync(path, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.equal(events.length, 2);
    assert.equal(events[0].event, "request");
    assert.equal(events[0].url, "/auth?state=synthetic-state");
    assert(events[0].headers.includes("Basic synthetic-only"));
    assert(events[0].headers.includes("fixture=original"));
    assert.equal(events[1].event, "response");
    assert.equal(events[1].id, events[0].id);
    assert.equal(events[1].status, 302);
    assert.equal(events[1].headers.location, "/callback?state=synthetic-state");
    assert.deepEqual(events[1].headers["set-cookie"], ["fixture=synthetic-cookie; HttpOnly"]);
    assert(events[1].durationMs >= 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    rmSync(root, { recursive: true, force: true });
  }
});
