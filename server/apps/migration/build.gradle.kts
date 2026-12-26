plugins {
    java
    alias(libs.plugins.spring.boot)
}

springBoot {
    buildInfo {
        properties {
            name.set("taskmigo-migration")
            additional.set(mapOf("revision" to rootProject.extra["taskmigoRevision"].toString()))
            excludes.set(setOf("time"))
        }
    }
}

tasks.bootJar {
    archiveFileName = "migration.jar"
}

description = "Taskmigo database migration application"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    testImplementation(platform(libs.spring.modulith.bom))
    testImplementation(libs.spring.modulith.starter.test)
    testImplementation(libs.archunit.junit5)
    testImplementation(project(":testing:architecture"))
    testImplementation(project(":testing:postgres"))

    implementation(project(":modules:foundation:spring"))
    implementation(project(":modules:audit"))
    implementation(project(":modules:authorization"))
    implementation(project(":modules:identity"))
    implementation(project(":modules:organization"))
    implementation(project(":modules:ticket"))
    runtimeOnly(project(":modules:database"))
    runtimeOnly(libs.jspecify)
    implementation(libs.spring.boot.core.starter)
    implementation(libs.spring.boot.starter.jdbc)
    implementation(libs.spring.boot.starter.data.jpa)
    implementation(libs.spring.boot.starter.flyway)
    implementation(libs.flyway.postgresql)
    implementation(libs.spring.boot.starter.validation)
    implementation(libs.spring.boot.security.oauth2.authorization.server)
    implementation(libs.jackson.dataformat.yaml)
    implementation(libs.re2j)

    testImplementation(libs.spring.boot.starter.test)
    testImplementation(libs.spring.boot.testcontainers)
    testImplementation(libs.testcontainers.junit.jupiter)
    testImplementation(libs.testcontainers.postgresql)
}
