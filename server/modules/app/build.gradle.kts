plugins {
    `java-library`
}

description = "Taskmigo App bounded context"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    annotationProcessor(platform(libs.spring.boot.bom))
    annotationProcessor(libs.hibernate.processor)
    testImplementation(project(":testing:architecture"))

    implementation(platform(libs.spring.boot.bom))
    implementation(project(":modules:internal:jpa-query"))
    implementation(project(":modules:audit"))
    implementation(libs.spring.boot.starter.data.jpa)
    implementation(libs.jackson.dataformat.yaml)
    implementation(libs.re2j)

    api(project(":modules:authorization"))

    testImplementation(platform(libs.spring.boot.bom))
    testImplementation(libs.spring.boot.starter.test)
}
