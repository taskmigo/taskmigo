plugins {
    `java-library`
}

description = "Masks sensitive data before Taskmigo stores or sends it"

// The rules are shared with the client, which owns the file; the server image receives it from the client build context.
val redactionRules = providers.gradleProperty("redactionRulesFile")
    .map { file(it) }
    .orElse(
        rootProject.layout.projectDirectory
            .file("../client/packages/foundation/src/node/redaction-rules.json")
            .asFile,
    )

// Cases shared with the client tests (repository-level `testing/redaction`).
val redactionCases = layout.projectDirectory.file("../../../../testing/redaction/cases.json")

tasks.processResources {
    from(redactionRules) {
        into("io/taskmigo/foundation/redaction")
        rename { "redaction-rules.json" }
    }
    doFirst {
        require(redactionRules.get().isFile) { "Missing redaction rules: ${redactionRules.get()}" }
    }
}

tasks.test {
    inputs.file(redactionCases)
    systemProperty("taskmigo.redaction.cases", redactionCases.asFile.absolutePath)
}

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    implementation(platform(libs.spring.boot.bom))
    implementation(libs.jackson.databind)
    // Linear time: the scanned text comes from users.
    implementation(libs.re2j)

    testImplementation(libs.spring.boot.starter.test)
}
