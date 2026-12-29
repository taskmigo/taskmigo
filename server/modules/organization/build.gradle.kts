plugins {
    id("java-library")
}

description = "Taskmigo Organization and Project ownership bounded context"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    implementation(platform(libs.spring.boot.bom))
    implementation(libs.spring.boot.starter.data.jpa)
    implementation(libs.re2j)

    api(project(":modules:foundation:core"))
    implementation(project(":modules:audit"))

    testImplementation(platform(libs.spring.boot.bom))
    testImplementation(project(":modules:database"))
    testImplementation(project(":testing:postgres"))
    testImplementation(libs.spring.boot.starter.test)
    testImplementation(libs.spring.boot.testcontainers)
    testImplementation(libs.spring.boot.starter.jdbc)
    testImplementation(libs.spring.boot.starter.flyway)
    testImplementation(libs.flyway.postgresql)
    testImplementation(libs.testcontainers.junit.jupiter)
    testImplementation(libs.testcontainers.postgresql)
    testRuntimeOnly(libs.postgresql.driver)
}
