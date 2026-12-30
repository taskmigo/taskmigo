# Tools, runtimes, images, actions and Kubernetes

## Versions

| What | How |
| --- | --- |
| mise tools | `mise latest <tool>` |
| GitHub Actions and releases | `git ls-remote --tags --refs --sort=-v:refname https://github.com/<owner>/<repo>`, then the release page |
| Images | the publisher's tag list, then `docker buildx imagetools inspect <image>:<tag>` for the digest |
| Alpine packages pinned in `server/Dockerfile` | `apk policy <package>` in the new base image |

## Companions

Requirements particular to this area: the minimum runner of an action, the node images a Kind release publishes, the Kubernetes skew of `kubectl`.

| Version | Written in |
| --- | --- |
| Node.js | `mise.toml`, every `engines`, the Node images in both Dockerfiles, `@types/node` |
| pnpm | `mise.toml`, every `packageManager` and `engines`, `npm install --global pnpm@` in both Dockerfiles |
| Java | `mise.toml`, the Temurin images, the toolchain in `server/build.gradle.kts`, `.devcontainer/devcontainer.json`, `server/qodana.yaml` |
| mise | `min_version`, `version:` of every `jdx/mise-action` step, `.claude/hooks/session-start.sh` |
| PostgreSQL | `compose.yaml`, `deploy/kind/`, server test containers |
| Redis | `compose.yaml`, `deploy/kind/`, server test containers, `client/packages/redis/test/`, `ui-visual.yaml` |
| Kind, Kubernetes, Envoy Gateway | `mise.toml`, `KIND_NODE_IMAGE` and `ENVOY_GATEWAY_VERSION` in `Taskfile.yml`, the chart's `kubeVersion` |

## Rules

- Tool versions change as [CONTRIBUTING](../../../../CONTRIBUTING.md) describes, with their lockfile.
- An image keeps its distribution variant, and a pinned digest matches the new tag.
- A new PostgreSQL major version cannot open an old data directory: give the steps for local and self-hosted installations.
- Keep each action's reference style. It runs with the workflow's permissions, so apply the security review policy.

## Checks

- `mise ls --current`, then the checks of every area that reads the changed runtime.
- Images: `docker buildx bake --file .github/docker-bake.integration.hcl --load integration`.
- Helm, Kind, Kubernetes: `task kubernetes:validate`; Kubernetes Integration proves deployment.
- Actions run only in CI: name the workflows the pull request does not trigger.
