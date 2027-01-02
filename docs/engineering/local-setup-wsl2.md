---
type: Runbook
title: "Run Taskmigo locally on Windows (WSL2)"
description: "Set up WSL2, Docker and mise, then run Taskmigo on Kind or from source."
tags:
  - local-development
  - windows
  - wsl2
---

# Run Taskmigo locally on Windows (WSL2)

This guide takes a Windows machine with WSL2 and Docker to a running Taskmigo stack. It covers two ways to run the
application:

- **Option A: Kind (full stack).** Builds the real container images and deploys them with Helm, exactly like CI.
  Use it to check a change end to end or to run the E2E suite.
- **Option B: Development mode.** Runs PostgreSQL, Redis and RabbitMQ in Docker Compose and the server and client directly from source.
  Use it for day-to-day coding with fast restarts.

## Quick start

After the one-time setup in sections 1 to 3, these blocks start Taskmigo. Paste each block as it is. The blocks assume the
repository is in `~/src/taskmigo`, as in section 2.

**Development mode (Option B):** open three Ubuntu terminals, one per block below. The first server start compiles the
whole backend, so allow about five minutes.

```bash
# Terminal 1: PostgreSQL, Redis, RabbitMQ, sign-in page and database migration (exits when done)
cd ~/src/taskmigo
export TM_SYSTEM_PASSWORD=taskmigo TM_BROWSER_CLIENT_SECRET=taskmigo-local-browser-secret TM_BROWSER_HOST_NAME=http://localhost:3000
sh deploy/mail/certificates.sh
docker compose up -d --wait
(cd client && pnpm build:authorization)
(cd server && ./gradlew --no-daemon :apps:migration:bootRun)
```

```bash
# Terminal 2: server, keep it running (start it after Terminal 1 has finished)
cd ~/src/taskmigo/server
SPRING_SECURITY_OAUTH2_AUTHORIZATIONSERVER_ISSUER=http://localhost:8080 \
TASKMIGO_OAUTH_SIGNING_KEY_AUTO_CREATE=true \
SPRING_RABBITMQ_HOST=localhost \
SPRING_RABBITMQ_USERNAME=taskmigo \
SPRING_RABBITMQ_PASSWORD=taskmigo \
./gradlew :apps:web:bootRun
```

```bash
# Terminal 3: client, keep it running
cd ~/src/taskmigo
cat > client/hosts/web/.env.local <<'EOF'
TM_BROWSER_HOST_NAME=http://localhost:3000
TASKMIGO_API_INTERNAL_URL=http://localhost:8080
TASKMIGO_REDIS_MODE=standalone
TASKMIGO_REDIS_HOST=localhost
TASKMIGO_REDIS_PORT=6379
TASKMIGO_REDIS_TLS=false
TASKMIGO_REDIS_KEY_PREFIX=taskmigo
TASKMIGO_AUTH_ISSUER=http://localhost:8080
TASKMIGO_AUTH_CLIENT_ID=browser
TASKMIGO_AUTH_CLIENT_SECRET=taskmigo-local-browser-secret
# At least 32 characters
TASKMIGO_AUTH_SESSION_SECRET=taskmigo-local-session-secret-0123456789abcdef
TASKMIGO_AUTH_ALLOW_INSECURE_REQUESTS=true
TASKMIGO_AUTH_SCOPE=openid profile
TASKMIGO_AUTH_OIDC_STATE_VERSION=v1
TASKMIGO_AUTH_CALLBACK_PATH=/api/auth/callback
TASKMIGO_AUTH_POST_LOGOUT_REDIRECT_PATH=/
TASKMIGO_AUTH_DEFAULT_RETURN_TO=/overview
TASKMIGO_AUTH_RETURN_TO_PARAMETER=returnTo
TASKMIGO_AUTH_REFRESH_SKEW_MILLISECONDS=30000
TASKMIGO_AUTH_COOKIE_VERSION=v1
TASKMIGO_AUTH_COOKIE_HTTP_ONLY=true
TASKMIGO_AUTH_COOKIE_SAME_SITE=lax
TASKMIGO_AUTH_COOKIE_SECURE=false
TASKMIGO_AUTH_COOKIE_PATH=/
TASKMIGO_AUTH_SESSION_COOKIE_NAME=taskmigo_session
TASKMIGO_AUTH_SESSION_COOKIE_AAD=taskmigo-client:session:v1
TASKMIGO_AUTH_SESSION_MAX_AGE_SECONDS=28800
TASKMIGO_AUTH_TRANSACTION_COOKIE_NAME=taskmigo_auth_transaction
TASKMIGO_AUTH_TRANSACTION_COOKIE_AAD=taskmigo-client:transaction:v1
TASKMIGO_AUTH_TRANSACTION_MAX_AGE_SECONDS=600
EOF
cd client
pnpm dev
```

Open <http://localhost:3000>, choose **Open workspace** and sign in as `system` with password `taskmigo`.

**Full stack on Kind (Option A):**

```bash
cd ~/src/taskmigo
task kubernetes:cluster:create
task kubernetes:deploy
```

Then follow step A3 to open it from a Windows browser.

The [contribution guide](../../CONTRIBUTING.md) stays the source of truth for tool versions and required checks. This page
only adds the Windows and WSL2 specifics.

## Prerequisites

This guide assumes you already have:

- A WSL2 Linux distribution, such as Ubuntu, with systemd enabled.
- Docker with Compose and Buildx working from inside that distribution, through Docker Desktop's WSL integration or
  Docker Engine installed in WSL. Check with `docker compose version` and `docker buildx version`.
- Enough memory for WSL: at least 8GB for Option B and 12GB or more for Option A, set in `%UserProfile%\.wslconfig`.

## 1. Install the base packages and mise

In Ubuntu:

```bash
sudo apt update
sudo apt install -y git curl unzip build-essential ca-certificates
curl https://mise.run | sh
echo 'eval "$(~/.local/bin/mise activate bash)"' >> ~/.bashrc
exec bash
mise --version
```

[`mise.toml`](../../mise.toml) sets a minimum mise version. Run `mise self-update` if yours is older.

mise installs every pinned tool for the repository: Java (Temurin), Node.js, pnpm, Task, Helm, Kind, kubectl and Changie.
Do not install these with `apt`, `nvm` or SDKMAN, because a different version on `PATH` can shadow the pinned one.

## 2. Clone the repository into the Linux file system

Clone under your Linux home directory, **not** under `/mnt/c/...`. Builds on the Windows drive are many times slower,
and file watching for the Next.js dev server is unreliable there.

```bash
mkdir -p ~/src && cd ~/src
git clone https://github.com/taskmigo/taskmigo.git
cd taskmigo
```

[`.gitattributes`](../../.gitattributes) keeps Unix line endings whatever Git is set to do. A checkout that is older than
that file can still hold Windows line endings, which show as `set: illegal option -` from a container or `/bin/bash^M:
bad interpreter`. Commit or stash your changes, then check every file out again:

```bash
git rm --cached -r -q . && git reset --hard
```

The Compose services and `server/gradlew.bat` also run from a checkout on Windows itself. From PowerShell, write the
mail certificate with the shell of Git for Windows:
`& "$env:ProgramFiles\Git\bin\sh.exe" deploy/mail/certificates.sh`, or run `sh deploy/mail/certificates.sh` in Git Bash. The commands in this guide are
Bash, so run them in WSL or Git Bash. For a checkout on Windows, run
`git config --global core.longpaths true` before you clone, because some paths are long. The Kubernetes tasks need WSL.

To edit in VS Code on Windows, install the **WSL** extension and run `code .` from the repository in Ubuntu.

## 3. Install the toolchain and root dependencies

Review [`mise.toml`](../../mise.toml) before trusting it, then run from the repository root:

```bash
mise trust
mise install --locked
pnpm install --frozen-lockfile
mise ls --current
```

The root, `client/`, `e2e/` and `visual/` folders are separate pnpm workspaces, each with its own lockfile. Install the client
workspace now, since both options need it:

```bash
(cd client && pnpm install --frozen-lockfile)
```

## Option A: Run the full stack on Kind

The [`Taskfile.yml`](../../Taskfile.yml) does the deployment work on a [Kind](https://kind.sigs.k8s.io/) cluster
(Kubernetes in Docker). Every task addresses the cluster through its own `kind-<name>` context (default
`kind-taskmigo`), so other clusters in your kubeconfig are never changed.

### A1. Create the cluster

```bash
task kubernetes:cluster:create
```

This creates a lightweight single-node cluster named `taskmigo` from a pinned Kubernetes node image. To test
distributed scenarios, create a cluster with one control-plane and two worker nodes instead:

```bash
task kubernetes:cluster:create KIND_TOPOLOGY=multi-node
```

Use `KIND_CLUSTER=<name>` to select or create another cluster. An existing cluster is kept as it is; delete it first to
change its topology.

### A2. Build and deploy

```bash
task kubernetes:deploy
```

This builds the `migration`, `web`, `worker` and `client` images with Docker Buildx, loads them onto every Kind node,
creates the `taskmigo-local` namespace, local credentials, PostgreSQL, Redis and RabbitMQ, installs Envoy Gateway, installs the Helm
chart and verifies the deployment. The first run downloads a lot and can take 15 minutes or more.

When it finishes, it prints the endpoints and the `system` user's password, for example:

```text
URL:      http://taskmigo.internal.com
API docs: http://taskmigo.internal.com/api/docs
Host entry: 172.18.0.2 taskmigo.internal.com
Username: system
Password: taskmigo
```

Print them again at any time with `task kubernetes:info`.

### A3. Open Taskmigo from a Windows browser

With Docker Engine running inside WSL, the Kind node address (such as `172.18.0.2`) only exists inside WSL, so a Windows
browser cannot reach it. Forward the gateway to the WSL loopback address instead. WSL2 then exposes it on Windows
`localhost`.

The OAuth issuer and redirect URIs use `http://taskmigo.internal.com` on port 80, so the forward has to listen on port 80.
Allow unprivileged processes to bind it, then start the forward in its own terminal:

```bash
sudo sysctl -w net.ipv4.ip_unprivileged_port_start=80

ENVOY_SERVICE="$(kubectl --context kind-taskmigo -n envoy-gateway-system get service \
  -l gateway.envoyproxy.io/owning-gateway-name=taskmigo-local \
  -o jsonpath='{.items[0].metadata.name}')"
kubectl --context kind-taskmigo -n envoy-gateway-system port-forward --address 127.0.0.1 "service/$ENVOY_SERVICE" 80:80
```

Then, on Windows, open **PowerShell as Administrator** and run:

```powershell
Add-Content -Path "$env:SystemRoot\System32\drivers\etc\hosts" -Value "127.0.0.1 taskmigo.internal.com"
```

Open <http://taskmigo.internal.com> in a Windows browser and sign in as `system` with the password printed by `task kubernetes:info`.

To use a browser inside WSL instead (for example through WSLg or Playwright), add the `Host entry` address printed by
`task kubernetes:info` to `/etc/hosts` in Ubuntu as `<address> taskmigo.internal.com`. No port forward is needed in that
case. The node address is only reachable from the Docker host on Linux and WSL2 with Docker Engine; Docker Desktop
does not route to it.

### A4. Iterate, test and clean up

```bash
task kubernetes:deploy        # rebuild and redeploy after a change
task kubernetes:test          # run the Helm integration tests
task kubernetes:diagnostics   # dump resources and logs after a failure
task kubernetes:reset         # remove Taskmigo but keep the Kind cluster
task kubernetes:cluster:delete  # remove the whole cluster
```

To deploy two pods of each application from the start, run `task kubernetes:deploy REPLICAS=2`. Add
`REDIS_MODE=sentinel` to use Redis Sentinel as in production. With a `multi-node`
cluster, `task kubernetes:verify:distributed` scales the web, worker and client applications to two replicas, checks that
each runs on more than one node and leaves them at two replicas.

Local data is not durable. PostgreSQL stores its data in the pod's own filesystem, so deleting its pod or running
`task kubernetes:reset` loses it, and `task kubernetes:cluster:delete` removes every Kind node together with its
volumes, including the web signing key. Only the selected cluster is affected.

To run the E2E suite against this deployment, follow the [E2E guide](../../e2e/README.md) with
`E2E_BASE_URL=http://taskmigo.internal.com`, `E2E_AUTH_ORIGIN=http://taskmigo.internal.com`, `E2E_USERNAME=system`
and the password from `task kubernetes:info`.

## Option B: Run from source in development mode

In this mode everything listens on `localhost`, and WSL2 forwards those ports to Windows automatically:

| Process                   | Address                 |
| ------------------------- | ----------------------- |
| PostgreSQL (Compose)      | `localhost:5432`        |
| Redis (Compose)           | `localhost:6379`        |
| Server `web` (API, OAuth) | `http://localhost:8080` |
| Client (Next.js)          | `http://localhost:3000` |

Pick local secrets once and reuse them in every terminal. The values below are examples for a local machine only:

```bash
export TM_SYSTEM_PASSWORD=taskmigo
export TM_BROWSER_CLIENT_SECRET=taskmigo-local-browser-secret
export TM_BROWSER_HOST_NAME=http://localhost:3000
```

### B1. Start PostgreSQL, Redis and RabbitMQ

From the repository root:

```bash
sh deploy/mail/certificates.sh
docker compose up -d --wait
docker compose ps
```

The first command writes the certificate of the test mail server into `.dev/mail/`, which Git ignores. It keeps a
certificate that is still valid. Without one, `docker compose up` stops and names the missing file.

[`compose.yaml`](../../compose.yaml) creates the `taskmigo` database, user and password, which match the server defaults
in `application-database.yaml`. Override them with `TASKMIGO_DATABASE_URL`, `TASKMIGO_DATABASE_USERNAME` and
`TASKMIGO_DATABASE_PASSWORD` if you use another database.

### B2. Build the sign-in page

The `web` server packages the React sign-in page from `client/hosts/authorization/dist`, and its build fails without it:

```bash
(cd client && pnpm build:authorization)
```

Rebuild it whenever you change `client/hosts/authorization/` or the packages it uses.

### B3. Run the database migration

The migration application owns the Flyway schema and the installation data: the `system` user, the browser OAuth
client and the optional first Ticket. Run it before the first start of `web`, and again after pulling schema changes:

```bash
cd server
./gradlew --no-daemon :apps:migration:bootRun
```

It exits after it finishes. `TM_SYSTEM_PASSWORD` is only an initial password: later runs keep the stored hash. Set
`TM_INIT_FIRST_TICKET=false` before the first run to skip the example Ticket.

### B4. Start the server

In a new terminal, from `server/`:

```bash
export SPRING_SECURITY_OAUTH2_AUTHORIZATIONSERVER_ISSUER=http://localhost:8080
export TASKMIGO_OAUTH_SIGNING_KEY_AUTO_CREATE=true
export SPRING_RABBITMQ_HOST=localhost SPRING_RABBITMQ_USERNAME=taskmigo SPRING_RABBITMQ_PASSWORD=taskmigo
./gradlew :apps:web:bootRun
```

The first start creates an OAuth signing key under `server/apps/web/data/`, which Git ignores. The API reference is at
<http://localhost:8080/api/docs>.

Neither `web` nor `worker` starts without a RabbitMQ, and Taskmigo has no default one.

The background `worker` application is optional for most UI work. Start it in another terminal, with the same
`SPRING_RABBITMQ_*` variables, with `./gradlew :apps:worker:bootRun` when you need it.

### B5. Start the client

Create `client/hosts/web/.env.local` (Git ignores `.env*` files) with the `cat` command in the Terminal 3 block of the
[Quick start](#quick-start). The client validates every variable at startup. The values mirror the Helm chart defaults in
[`helm/taskmigo/values.yaml`](../../helm/taskmigo/values.yaml) and match the secrets exported earlier.

Then start the dev server:

```bash
cd client
pnpm dev
```

The dev server touches `client/hosts/web/next-env.d.ts`; do not commit that change. It also keeps the managed blocks of the
[Web agent instructions](../../client/hosts/web/AGENTS.md) current; commit those when `next` changes them.

### Email (optional)

Email needs a key that encrypts the mail password and a mail server. `docker compose up -d` (after `sh deploy/mail/certificates.sh`) starts
[Mailpit](https://mailpit.axllent.org/docs/), which only catches mail and shows it at <http://localhost:8025>. Before
you start `web` and `worker`, export the same key for both:

```bash
export TASKMIGO_SECRET_KEY="dev:$(openssl rand -base64 32)"   # keep it: a new key cannot read a saved password
```

The Worker also has to trust the authority that signed the certificate of Mailpit:

```bash
export TASKMIGO_EMAIL_CA_FILE="$(git rev-parse --show-toplevel)/.dev/mail/ca.crt"
./gradlew :apps:worker:bootRun
```

Under **System settings → Email** save host `localhost`, port `1025`, STARTTLS and, under Authentication, user name and
password `taskmigo`.

### B6. Verify

Open <http://localhost:3000> in a Windows browser and choose **Open workspace**. It redirects to the server's login page
on `localhost:8080`; sign in as `system` with your `TM_SYSTEM_PASSWORD`. After sign-in you land on the workspace overview.

Quick checks from Ubuntu:

```bash
curl -fsS http://localhost:8080/.well-known/openid-configuration | head -c 200; echo
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8080/api/v0/permissions   # expect 401
curl -fsS -o /dev/null -w '%{http_code}\n' http://localhost:3000/                  # expect 200
```

### B7. Debug in VS Code

[`.vscode/launch.json`](../../.vscode/launch.json) has launch configurations for the migration, web and worker
applications. Open the repository through the VS Code WSL extension and install the Java extensions inside WSL. The
migration configuration does not set `TM_SYSTEM_PASSWORD`, `TM_BROWSER_CLIENT_SECRET` or `TM_BROWSER_HOST_NAME`, so
export them before you start VS Code or add them to the configuration's `env`.

### B8. Stop and reset

```bash
docker compose down        # stop the services and keep the database
docker compose down -v     # also delete the database volume, for a fresh installation
```

After `down -v`, run the migration again before starting `web`.

## Run the checks before a pull request

These commands come from [CONTRIBUTING.md](../../CONTRIBUTING.md#verification). Run them one at a time, not in parallel:

```bash
pnpm run format:check                       # repository root
(cd server && ./gradlew --no-daemon build)  # needs Docker for Testcontainers
(cd client && pnpm lint && pnpm typecheck)
(cd client && pnpm test --coverage --project unit --project integration)  # needs Docker for Redis
(cd client && pnpm test --project browser --project color)  # needs the Playwright browsers
```

Install the browsers once, from `client/`: `pnpm exec playwright install --with-deps chromium firefox webkit`.

## Troubleshooting

| Symptom                                                                           | Fix                                                                                                                                                                                       |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mise` uses the wrong Java or Node version                                        | Run `mise ls --current`. Remove other versions from `PATH` (`nvm`, SDKMAN, `apt` packages), or prefix commands with `mise exec --`.                                                       |
| `/bin/bash^M: bad interpreter`, `set: illegal option -` or `./gradlew: not found` | The checkout is older than `.gitattributes` and has Windows line endings. Check the files out again as in [step 2](#2-clone-the-repository-into-the-linux-file-system).                   |
| A test email fails with an invalid certificate a month after the first start      | The certificate of Mailpit is valid for 30 days. Run `sh deploy/mail/certificates.sh`, then `docker compose up -d --force-recreate mailpit`, and restart the Worker.                      |
| `bind source path does not exist: …/.dev/mail` from Compose                       | Write the mail certificate first: `sh deploy/mail/certificates.sh`.                                                                                                                       |
| `Permission denied` from `deploy/mail/certificates.sh`                            | An earlier Compose service wrote `.dev/mail` as root. Remove it once with `sudo rm -rf .dev/mail` and run the script again.                                                               |
| Builds are very slow, or the dev server misses file changes                       | The repository is under `/mnt/c`. Move it to `~/src`.                                                                                                                                     |
| `Build @taskmigo/authorization before packaging the web application.`             | Run `pnpm build:authorization` in `client/` (step B2).                                                                                                                                    |
| `web` fails with a Hibernate schema validation error                              | The schema is missing or out of date. Run the migration (step B3). For a clean start, `docker compose down -v` first.                                                                     |
| Port `5432` is already in use                                                     | Another PostgreSQL runs on Windows or in WSL. Stop it, or change the published port in a local Compose override and set `TASKMIGO_DATABASE_URL` to match.                                 |
| The client exits with a Zod configuration error                                   | A variable in `client/hosts/web/.env.local` is missing or invalid. `TASKMIGO_AUTH_SESSION_SECRET` must be at least 32 characters.                                                         |
| Sign-in fails with `invalid_client` or a redirect URI error                       | `TASKMIGO_AUTH_CLIENT_SECRET` must equal `TM_BROWSER_CLIENT_SECRET`, and `TM_BROWSER_HOST_NAME` must be `http://localhost:3000` when the migration runs. Fix the values and run it again. |
| Sign-in fails with an issuer mismatch                                             | `TASKMIGO_AUTH_ISSUER` and `SPRING_SECURITY_OAUTH2_AUTHORIZATIONSERVER_ISSUER` must both be `http://localhost:8080`.                                                                      |
| Windows browser cannot open `localhost:3000` or `localhost:8080`                  | Run `wsl --update`. If it still fails, check that the process listens on `0.0.0.0` or `127.0.0.1`, or try `networkingMode=mirrored` in `.wslconfig`.                                      |
| `taskmigo.internal.com` does not load on Windows (Option A)                       | Keep the port forward from step A3 running and check the Windows `hosts` entry points to `127.0.0.1`.                                                                                     |
| `task kubernetes:deploy` fails or Kind pods are `OOMKilled`                       | Give WSL more memory (`.wslconfig`), then recreate the cluster. Run `task kubernetes:diagnostics` for logs.                                                                               |
| Kind cannot pull images behind a corporate proxy or VPN                           | Configure the Docker daemon proxy, or disconnect the VPN for the first deployment, then run `task kubernetes:cluster:create` again.                                                       |
