plugins {
    `java-library`
}

description = "Framework-neutral Taskmigo primitives and contracts"

// Official Unicode conformance data shared with the client tests (repository-level `testing/unicode`).
val graphemeBreakTest = layout.projectDirectory.file(
    "../../../../testing/unicode/GraphemeBreakTest.txt",
)

tasks.test {
    inputs.file(graphemeBreakTest)
    systemProperty("taskmigo.unicode.graphemeBreakTest", graphemeBreakTest.asFile.absolutePath)
}

dependencies {
    implementation(libs.icu4j)

    testImplementation(platform(libs.spring.boot.bom))
    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("org.assertj:assertj-core")
    testImplementation(libs.archunit.junit5)
}
