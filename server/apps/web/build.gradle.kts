import org.gradle.api.tasks.compile.JavaCompile

plugins {
    java
    alias(libs.plugins.spring.boot)
}

springBoot {
    buildInfo {
        properties {
            name.set("taskmigo-web")
            additional.set(mapOf("revision" to rootProject.extra["taskmigoRevision"].toString()))
            excludes.set(setOf("time"))
        }
    }
}

tasks.bootJar {
    archiveFileName = "web.jar"
}

description = "Taskmigo HTTP and OAuth application"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    testImplementation(platform(libs.spring.modulith.bom))
    testImplementation(libs.spring.modulith.starter.test)
    testImplementation(libs.archunit.junit5)
    testImplementation(project(":testing:architecture"))
    testImplementation(project(":testing:postgres"))

    implementation(project(":modules:foundation:spring"))
    implementation(project(":modules:query"))
    implementation(project(":modules:audit"))
    implementation(project(":modules:authorization"))
    implementation(project(":modules:identity"))
    implementation(project(":modules:organization"))
    implementation(project(":modules:ticket"))
    implementation(project(":modules:email"))
    // Provides datasource/JPA runtime configuration; apps/migration owns migration execution.
    runtimeOnly(project(":modules:database"))
    runtimeOnly(libs.jspecify)
    // CI diagnostics: inert unless an OTLP endpoint is configured (see application.yaml).
    runtimeOnly(libs.spring.boot.starter.opentelemetry)
    runtimeOnly(libs.datasource.micrometer.spring.boot)
    implementation(libs.spring.boot.starter.jdbc)
    implementation(libs.spring.boot.starter.data.redis)
    implementation(libs.spring.integration.redis)
    implementation(libs.spring.boot.starter.session.jdbc)
    implementation(libs.spring.boot.starter.webmvc)
    implementation(libs.spring.boot.starter.thymeleaf)
    implementation(libs.spring.boot.starter.validation)
    implementation(libs.spring.boot.starter.oauth2.authorization.server)
    implementation(libs.spring.boot.starter.oauth2.resource.server)
    compileOnly(libs.springdoc.openapi.starter.common)
    implementation(libs.scalar.webmvc)

    testImplementation(libs.spring.boot.starter.test)
    testImplementation("io.micrometer:micrometer-core")
    testImplementation(libs.spring.boot.testcontainers)
    testImplementation(libs.spring.boot.starter.data.jpa)
    testImplementation(libs.spring.boot.starter.flyway)
    testImplementation(libs.flyway.postgresql)
    testImplementation(libs.testcontainers.junit.jupiter)
    testImplementation(libs.testcontainers.postgresql)
    testImplementation(libs.testcontainers.rabbitmq)
}

tasks.test {
    // The log writes in the background and would hold connections while the test database is replaced.
    systemProperty("taskmigo.acl-log.recording", "false")
    // Cached test contexts run side by side, so each takes a free health port.
    systemProperty("taskmigo.health.port", "0")
}

// Tests that check what an installed Role may do read the definitions that the migration application installs.
tasks.processTestResources {
    val definitions = "apps/migration/src/main/resources/migration/reconciliation/identity-access"
    from(rootProject.layout.projectDirectory.dir(definitions)) {
        include("groups.yaml", "roles.yaml", "statements.yaml")
        into("installed-access")
    }
}

tasks.withType<JavaCompile>().configureEach {
    options.compilerArgs.add("-parameters")
}

// The frontend build owns its output. Gradle only packages the completed Vite application.
val authorizationUi = providers.gradleProperty("authorizationUiDirectory")
    .map { file(it) }
    .orElse(rootProject.layout.projectDirectory.dir("../client/hosts/authorization/dist").asFile)

tasks.processResources {
    inputs.dir(authorizationUi).withPathSensitivity(PathSensitivity.RELATIVE)
    from(authorizationUi) {
        include("index.html")
        into("templates")
        rename("index.html", "login.html")
    }
    from(authorizationUi) {
        include("assets/**")
        into("static/login")
    }
    doFirst {
        val directory = authorizationUi.get()
        require(directory.resolve("index.html").isFile && directory.resolve("assets").isDirectory) {
            "Build @taskmigo/authorization before packaging the web application."
        }
    }
}
