variable "TASKMIGO_BUILD_VERSION" {
  default = ""
}

variable "TASKMIGO_BUILD_REVISION" {
  default = "unknown"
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
    TASKMIGO_BUILD_REVISION = TASKMIGO_BUILD_REVISION
  }
  labels = {
    "org.opencontainers.image.version"  = TASKMIGO_BUILD_VERSION
    "org.opencontainers.image.revision" = TASKMIGO_BUILD_REVISION
  }
  tags       = ["taskmigo-client:integration"]
}
