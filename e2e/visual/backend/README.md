# Visual backend fixtures

Mock the backend, never the application. Playwright starts the normal production Next.js build on port 4173, a test-only OIDC provider on 4174, and an MSW HTTP server on 4175. All listen on loopback only.

- `auth/`: oidc-provider owns discovery, authorization, PKCE, tokens, JWKS, sessions and RP-initiated logout. The Express adapter serves the real Vite artifact and renders only the three server-owned context attributes. Synthetic credentials are preview / preview. First-party consent is completed by the fixture, not by duplicating a production screen.
- `api/`: @msw/source reads the existing OpenAPI 3.1 snapshot and @msw/serve serves its generated handlers. Overrides are prepended for explicit scenarios. The same handler factory can be used by MSW Node tests. Unknown endpoints return 404.
- `npm run mock:types`: openapi-typescript generates types directly from the same committed contract. The generated output is ignored and refreshed before typecheck; it is not a separately maintained contract.

Each visual test supplies its unique Playwright test ID in the fixture-only `x-taskmigo-visual-scenario` header. The existing production BFF forwards it; direct fixture seed and restore calls send the same scope explicitly. Ticket Type mutations affect only that scope, unscoped mutations are rejected, and unmodified scopes read the original typed fixtures. No production route or session behavior is changed. The handler factory owns the scoped state for the lifetime of its server.

Generated responses are useful for exploration. Business data used in visual baselines must have explicitly typed, stable scenario fixtures; Workspace scenarios use explicit typed ticket, type, person, group and role fixtures from the generated schemas. The fixture smoke test verifies stable rows, empty filtering and unknown route behavior. MSW Source does not by itself validate custom response bodies or request schemas at runtime. Add contract validation for domain scenarios when those scenarios are introduced; the current smoke test proves generation from the actual snapshot, HTTP resolution and unknown-route behavior. The existing snapshot contains a contradictory type:null plus Error $ref; this is a contract defect, not a reason to relax the production API. Successful fixture envelopes retain null errors and check remaining fields against generated types. Real backend behavior remains covered by deployed E2E.

Run from the repository root:

```sh
pnpm --dir client install --frozen-lockfile
pnpm --dir client preview:build
npm --prefix e2e install --no-audit --no-fund --package-lock=false
npm --prefix e2e run typecheck
npm --prefix e2e run visual:check:test
npm --prefix e2e run visual:capture
npm --prefix e2e run visual:verify
```

No application-specific preview flag, session injection or duplicate route tree is permitted. Never enter real credentials or expose these fixtures outside loopback.
