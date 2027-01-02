plugins {
    `java-library`
}

description = "Taskmigo Email delivery, mail server settings and test send"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    annotationProcessor(platform(libs.spring.boot.bom))
    annotationProcessor(libs.hibernate.processor)
    testImplementation(platform(libs.spring.modulith.bom))
    testImplementation(libs.spring.modulith.starter.test)
    testImplementation(project(":testing:architecture"))

    implementation(platform(libs.spring.boot.bom))
    implementation(platform(libs.spring.modulith.bom))
    api(project(":modules:foundation:core"))
    implementation(project(":modules:foundation:spring"))
    api(project(":modules:authorization"))
    api(project(":modules:query"))
    implementation(project(":modules:audit"))
    implementation(project(":modules:identity"))
    implementation(project(":modules:internal:jpa-query"))

    implementation(libs.spring.boot.starter.data.jpa)
    implementation(libs.spring.boot.starter.rabbitmq)
    implementation(libs.spring.modulith.starter.jpa)
    implementation(libs.spring.boot.core.starter)
    implementation("io.micrometer:micrometer-core")
    implementation(libs.re2j)

    testImplementation(libs.spring.boot.starter.test)
}
