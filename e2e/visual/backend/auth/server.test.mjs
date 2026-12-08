import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { renderContext } from "./server.mjs";

test("renders only server-owned context into the actual production HTML shell", () => {
  const html = readFileSync(new URL("../../../../client/apps/authorization/index.html", import.meta.url), "utf8");
  for (const failed of [false, true]) {
    const rendered = renderContext(html, "synthetic-interaction", failed);
    assert.match(rendered, /name="_csrf" content="synthetic-interaction"/);
    assert.match(rendered, /name="_csrf_parameter" content="_csrf"/);
    assert.match(rendered, new RegExp('data-login-failed="' + failed + '"'));
    assert.equal(
      rendered
        .replace('content="synthetic-interaction"', 'th:content="${loginCsrf.token}"')
        .replace('content="_csrf"', 'th:content="${loginCsrf.parameterName}"')
        .replace('data-login-failed="' + failed + '"', 'th:attr="data-login-failed=${loginFailed}"'),
      html,
    );
  }
  assert.throws(() => renderContext(html, "<script>", false), /Invalid fixture interaction identifier/);
  assert.throws(() => renderContext("", "synthetic-interaction", false), /Missing server context marker/);
});
