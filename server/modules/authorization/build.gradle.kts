plugins {
    `java-library`
}

description = "Taskmigo Access Control bounded context"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    annotationProcessor(platform(libs.spring.boot.bom))
    annotationProcessor(libs.hibernate.processor)
    testImplementation(platform(libs.spring.modulith.bom))
    testImplementation(libs.spring.modulith.starter.test)
    testImplementation(project(":testing:architecture"))

    implementation(platform(libs.spring.boot.bom))
    implementation(libs.spring.boot.core.starter)
    implementation("io.micrometer:micrometer-observation")
    api(project(":modules:foundation:core"))
    implementation(project(":modules:foundation:redaction"))
    implementation(project(":modules:audit"))
    implementation(project(":modules:organization"))
    implementation(project(":modules:internal:language"))
    api(project(":modules:query"))
    implementation(project(":modules:internal:jpa-query"))
    implementation(libs.spring.boot.starter.data.jpa)
    implementation(platform(libs.guava.bom))
    implementation(libs.guava)
    implementation(libs.re2j)
    implementation(libs.jackson.databind)

    testImplementation(libs.spring.boot.starter.test)
    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("org.assertj:assertj-core")
}
