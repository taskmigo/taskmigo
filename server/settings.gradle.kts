pluginManagement {
    includeBuild("build-logic")

    repositories {
        gradlePluginPortal()
        mavenCentral()
    }
}

rootProject.name = "taskmigo"

if (providers.gradleProperty("taskmigoServerCi").isPresent) {
    buildCache {
        local {
            // Keep mutable task outputs separate from the shared dependency cache.
            directory = File(gradle.gradleUserHomeDir, "taskmigo-server-build-cache")
        }
    }
}

include(
    ":modules:foundation:core",
    ":modules:foundation:redaction",
    ":modules:foundation:spring",
    ":modules:internal:language",
    ":modules:query",
    ":modules:internal:jpa-query",
    ":modules:authorization",
    ":modules:database",
    ":modules:audit",
    ":modules:identity",
    ":modules:internal:eav",
    ":modules:organization",
    ":modules:ticket",
    ":modules:email",
    ":benchmarks:authorization",
    ":testing:architecture",
    ":testing:postgres",
    ":testing:traceability-fixture",
    ":apps:migration",
    ":apps:openapi-generator",
    ":apps:web",
    ":apps:worker",
)
