variable "TASKMIGO_BUILD_VERSION" {
  default = ""
}

variable "TASKMIGO_BUILD_REVISION" {
  default = "unknown"
}

# "1" keeps RPC tracing in the browser bundle of this disposable integration image.
variable "E2E_DIAGNOSTICS" {
  default = ""
}

group "integration" {
  targets = ["migration", "web", "worker", "client"]
}

target "_server" {
  context    = "server"
  contexts = {
    ui_source = "client"
  }
  dockerfile = "Dockerfile"
  args = {
    TASKMIGO_BUILD_REVISION = TASKMIGO_BUILD_REVISION
  }
  labels = {
    "org.opencontainers.image.version"  = TASKMIGO_BUILD_VERSION
    "org.opencontainers.image.revision" = TASKMIGO_BUILD_REVISION
  }
}

target "migration" {
  inherits = ["_server"]
  target   = "migration"
  tags     = ["taskmigo-migration:integration"]
}

target "web" {
  inherits = ["_server"]
  target   = "web"
  tags     = ["taskmigo-web:integration"]
}

target "worker" {
  inherits = ["_server"]
  target   = "worker"
  tags     = ["taskmigo-worker:integration"]
}

target "client" {
  context    = "client"
  dockerfile = "Dockerfile"
  args = {
    TASKMIGO_BUILD_REVISION  = TASKMIGO_BUILD_REVISION
    TASKMIGO_RPC_DIAGNOSTICS = E2E_DIAGNOSTICS
  }
  labels = {
    "org.opencontainers.image.version"  = TASKMIGO_BUILD_VERSION
    "org.opencontainers.image.revision" = TASKMIGO_BUILD_REVISION
  }
  tags       = ["taskmigo-client:integration"]
}

# Local integration uses the original four targets without accessing GitHub Actions cache.
group "integration-ci" {
  targets = ["ci-migration", "ci-web", "ci-worker", "ci-client"]
}

# A run on next also exports its revision-independent stages. A pull request only reads them: its own copies would push
# the ones of next out of the cache quota, and every other pull request would then build from the start.
group "integration-cache" {
  targets = ["server-compile-cache", "server-runtime-cache", "client-source-cache"]
}

target "_server-ci-cache" {
  cache-from = [
    "type=gha,scope=taskmigo-integration-server-compile-v2",
    "type=gha,scope=taskmigo-integration-server-runtime-v2"
  ]
}

target "_client-ci-cache" {
  cache-from = [
    "type=gha,scope=taskmigo-integration-client-source-v2"
  ]
}

target "ci-migration" {
  inherits = ["migration", "_server-ci-cache"]
  output = ["type=docker"]
}

target "ci-web" {
  inherits = ["web", "_server-ci-cache"]
  output = ["type=docker"]
}

target "ci-worker" {
  inherits = ["worker", "_server-ci-cache"]
  output = ["type=docker"]
}

target "ci-client" {
  inherits = ["client", "_client-ci-cache"]
  output = ["type=docker"]
}

target "server-compile-cache" {
  inherits = ["_server", "_server-ci-cache"]
  target = "compile"
  output = ["type=cacheonly"]
  cache-to = ["type=gha,scope=taskmigo-integration-server-compile-v2,mode=max,ignore-error=true"]
}

target "server-runtime-cache" {
  inherits = ["_server", "_server-ci-cache"]
  target = "runtime"
  output = ["type=cacheonly"]
  cache-to = ["type=gha,scope=taskmigo-integration-server-runtime-v2,mode=max,ignore-error=true"]
}

target "client-source-cache" {
  inherits = ["client", "_client-ci-cache"]
  target = "source"
  tags = []
  output = ["type=cacheonly"]
  cache-to = ["type=gha,scope=taskmigo-integration-client-source-v2,mode=max,ignore-error=true"]
}
