# Authorization application

The Vite + React application owns the credential screen, native form and frontend assets. Its HTML entry is also the Thymeleaf shell consumed by Spring. Vite automatically emits content-hashed JavaScript and CSS; there is no separate HTML template, fragment generator or JavaScript filename mapping. Spring supplies a boolean failure state and CSRF context through the template. React submits a native same-origin POST /login; Spring Security validates the token and owns authentication and OAuth. JavaScript is required for credential controls.

From `client/`:

```sh
pnpm install --frozen-lockfile
pnpm build:authorization
```

The artifact is `hosts/authorization/dist/`. Spring packages the built HTML and assets using `:apps:web:processResources`. To build the server locally, build this artifact first, then run `./gradlew build` from `server/`. An external artifact directory can be supplied with `-PauthorizationUiDirectory=/absolute/path/to/dist`. Docker builds use the existing named `ui_source` context. Neither Java nor Gradle executes React at runtime. The native Vite output directory is replaced by each build.

Visual testing uses the same Vite-built HTML and assets directly from dist; a loopback `oidc-provider` fixture renders only the server-owned context and delegates the OIDC protocol to the library. The real Web app performs its own OAuth callback and session handling. Production security is verified separately in deployed E2E tests.

## Visual direction

Login follows the brand direction in [DESIGN.md](../../../DESIGN.md): function first, brand second. Desktop uses a larger form area and a restrained abstract brand panel. Mobile uses a compact brand header and rounded form surface. The shared credential pattern uses native controls with 48px composition-level sizing. Review exact browser candidates in both themes before approving a baseline.
