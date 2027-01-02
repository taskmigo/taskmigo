plugins {
    java
    alias(libs.plugins.spring.boot)
}

springBoot {
    buildInfo {
        properties {
            name.set("taskmigo-worker")
            additional.set(mapOf("revision" to rootProject.extra["taskmigoRevision"].toString()))
            excludes.set(setOf("time"))
        }
    }
}

tasks.bootJar {
    archiveFileName = "worker.jar"
}

description = "Taskmigo background worker application"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    testImplementation(platform(libs.spring.modulith.bom))
    testImplementation(libs.spring.modulith.starter.test)
    testImplementation(project(":testing:architecture"))

    implementation(platform(libs.spring.boot.bom))
    implementation(project(":modules:foundation:spring"))
    implementation(project(":modules:authorization"))
    implementation(project(":modules:identity"))
    implementation(project(":modules:ticket"))
    implementation(project(":modules:email"))
    implementation(libs.spring.boot.starter.rabbitmq)
    implementation(libs.spring.boot.starter.mail)
    implementation(libs.angus.mail)
    implementation(libs.re2j)
    implementation(project(":modules:audit"))
    runtimeOnly(project(":modules:database"))
    runtimeOnly(libs.jspecify)
    // CI diagnostics: inert unless an OTLP endpoint is configured (see application.yaml).
    runtimeOnly(libs.spring.boot.starter.opentelemetry)
    runtimeOnly(libs.datasource.micrometer.spring.boot)
    runtimeOnly(libs.postgresql.driver)
    implementation(libs.spring.boot.core.starter)

    testImplementation(libs.spring.boot.starter.test)
    testImplementation(project(":testing:postgres"))
    testImplementation(libs.spring.boot.testcontainers)
    testImplementation(libs.testcontainers.junit.jupiter)
    testImplementation(libs.testcontainers.postgresql)
    testImplementation(libs.testcontainers.rabbitmq)
    testImplementation(libs.spring.boot.starter.flyway)
    testImplementation(libs.flyway.postgresql)
    testImplementation(libs.spring.boot.starter.jdbc)
}

tasks.test {
    // Cached test contexts run side by side, so each takes a free health port.
    systemProperty("taskmigo.health.port", "0")
}
