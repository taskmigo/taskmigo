# Visual backend fixtures

Mock the backend, never the application. Playwright starts the normal production Next.js build on port 4173, a test-only OIDC provider on 4174, and an MSW HTTP server on 4175. All listen on loopback only.

The WebServer runs `.next/standalone/hosts/web/server.js`, matching the monorepo layout used by `client/Dockerfile`.
Next.js does not include `.next/static` in the standalone output by default; the visual startup copies it into the nested
application directory before launching the server. The fixture environment and loopback ports remain unchanged. Capture,
verification and selective reproduction use the same Playwright configuration. See the [Next.js standalone output guide](https://nextjs.org/docs/app/api-reference/config/next-config-js/output).

The runtime advisory in [issue #530](https://github.com/taskmigo/taskmigo/issues/530) is separate from standalone startup:
[oidc-provider 9.16.0](https://github.com/panva/node-oidc-provider/blob/v9.16.0/lib/index.js) and
[9.16.1](https://github.com/panva/node-oidc-provider/blob/v9.16.1/lib/index.js) both require an LTS release marker.
[Node 26.7.0](https://github.com/nodejs/node/blob/v26.7.0/src/node_version.h) lacks that marker, whereas
[26.15.0](https://github.com/nodejs/node/releases/tag/v26.15.0) is an LTS release. The shared mise pin, package engines and production
Docker Node image now target this LTS release. Verify the actual runtime and both startup advisories in visual CI;
do not suppress the advisory or introduce a fixture-only runtime.
The production Client image copies the Node binary and its required shared libraries, including `libatomic.so.1`,
from the pinned Alpine Node build stage. Its final non-root stage runs `node --version` at build time so missing
runtime libraries fail the image build rather than the Kubernetes startup probe.

- `auth/`: oidc-provider owns discovery, authorization, PKCE, tokens, JWKS, sessions and RP-initiated logout. The Express adapter serves the real Vite artifact and renders only the three server-owned context attributes. Synthetic credentials are preview / preview. First-party consent is completed by the fixture, not by duplicating a production screen.
- `api/`: @msw/source reads the existing OpenAPI 3.1 snapshot and @msw/serve serves its generated handlers. Overrides are prepended for explicit scenarios. The same handler factory can be used by MSW Node tests. Unknown endpoints return 404.
- `pnpm run mock:types`: Orval generates models and operation response types directly from the same committed contract. The directory `e2e/generated` is ignored and refreshed before typecheck; it is not a separately maintained contract. Fixtures consume type-only imports, not the generated HTTP client. The operation manifest ties the ticket list fixture to its GET route and HTTP 200 payload.

Each visual test supplies its unique Playwright test ID in the fixture-only `x-taskmigo-visual-scenario` header. The existing production BFF forwards it; direct fixture seed and restore calls send the same scope explicitly. Ticket Type mutations affect only that scope, unscoped mutations are rejected, and unmodified scopes read the original typed fixtures. No production route or session behavior is changed. The handler factory owns the scoped state for the lifetime of its server.

Generated responses are useful for exploration. Business data used in visual baselines must have explicitly typed, stable scenario fixtures; Workspace scenarios use explicit typed ticket, type, person, group and role fixtures from the generated schemas. The fixture smoke test verifies stable rows, empty filtering and unknown route behavior. MSW Source does not by itself validate custom response bodies or request schemas at runtime. Add contract validation for domain scenarios when those scenarios are introduced; the current smoke test proves generation from the actual snapshot, HTTP resolution and unknown-route behavior. The existing snapshot contains a contradictory type:null plus Error $ref; this is a contract defect, not a reason to relax the production API. Successful fixture envelopes retain null errors and check remaining fields against generated types. Real backend behavior remains covered by deployed E2E.

## Network diagnostics

The visual-only Playwright configuration captures native traces for every test and retains failing tests' `trace.zip` files, including network requests, redirects, headers, cookies and available request/response payloads. Screenshots, source copies and duplicate assertion attachments are disabled in the trace to reduce overhead; the normal visual evidence is unchanged. Set `VISUAL_TRACE_ALL=1` locally or set the GitHub repository variable `VISUAL_TRACE_ALL` to `1` to retain passing tests' traces too. Each pass has its own Playwright output directory.

The authorization fixture writes full unredacted request headers, URL/query, response status and application-set response headers to an adjacent `*-network/oidc.jsonl` file. Correlate records by request ID and UTC timestamp, and correlate OAuth requests by state and redirect location. This includes server-to-server requests reaching the loopback OIDC provider, which the browser trace cannot observe. It deliberately does not intercept request/response streams or capture backchannel bodies. No deployed E2E configuration or production logger is changed.

The UI Visual workflow uploads these raw diagnostics separately as `visual-network-traces-<shard>` for each capture shard and `visual-network-traces` for a reproduction (seven-day retention) even if the visual job fails. Open a downloaded trace with `pnpm --dir e2e exec playwright show-trace /absolute/path/to/trace.zip`. The raw files are excluded from the visual-review artifact and published review branch. They contain synthetic credentials, authorization codes, cookies and tokens, not redacted: use only with these loopback fixtures and never reuse this configuration with real secrets, accounts or deployed traffic.

Run from the repository root:

```sh
pnpm --dir client install --frozen-lockfile
pnpm --dir client preview:build
pnpm --dir e2e install --frozen-lockfile
pnpm --dir e2e run typecheck
pnpm --dir e2e run visual:check:test
pnpm --dir e2e run visual:capture
pnpm --dir e2e run visual:compare
```

No application-specific preview flag, session injection or duplicate route tree is permitted. Never enter real credentials or expose these fixtures outside loopback.
