plugins {
    `java-library`
}

description = "Taskmigo Spring Boot foundation and shared runtime defaults"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    api(project(":modules:foundation:core"))
    api(platform(libs.spring.boot.bom))
    api("org.springframework.boot:spring-boot-autoconfigure")
    api("org.springframework.security:spring-security-crypto")
    api("io.micrometer:micrometer-observation")
    implementation(libs.spring.boot.starter.validation)
    implementation(libs.re2j)
    implementation(libs.opentelemetry.logback.appender)
    // The appender is an alpha artifact that must not raise Spring Boot's managed OpenTelemetry version.
    implementation("io.opentelemetry:opentelemetry-api")
    implementation("ch.qos.logback:logback-classic")

    testImplementation(libs.spring.boot.starter.test)
    testImplementation("io.opentelemetry:opentelemetry-sdk-testing")
}
