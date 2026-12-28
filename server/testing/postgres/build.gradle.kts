import org.gradle.api.tasks.testing.Test

plugins {
    `java-library`
}

description = "Shared PostgreSQL integration test fixtures"

dependencies {
    implementation(platform(libs.spring.boot.bom))
    implementation(libs.spring.boot.starter.test)
    implementation("org.awaitility:awaitility")
    implementation(libs.spring.boot.testcontainers)
    implementation(libs.spring.boot.starter.jdbc)
    implementation(libs.spring.boot.starter.flyway)
    implementation(libs.flyway.postgresql)
    implementation(libs.testcontainers.postgresql)
    runtimeOnly(libs.postgresql.driver)

    testImplementation(project(":modules:database"))
}

tasks.named<Test>("test") {
    filter {
        excludeTestsMatching("io.taskmigo.testing.postgres.PostgresResetBenchmarkIntegrationTest")
        isFailOnNoMatchingTests = false
    }
}

tasks.register<Test>("postgresResetBenchmark") {
    group = "verification"
    description = "Compares PostgreSQL storage and cloning strategies on the same runner."
    dependsOn(tasks.testClasses)
    testClassesDirs = sourceSets["test"].output.classesDirs
    classpath = sourceSets["test"].runtimeClasspath
    filter {
        includeTestsMatching("io.taskmigo.testing.postgres.PostgresResetBenchmarkIntegrationTest")
    }
    outputs.upToDateWhen { false }
    outputs.doNotCacheIf("Performance measurements must be collected afresh") { true }
}

