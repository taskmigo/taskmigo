plugins {
    `java-library`
    alias(libs.plugins.pitest)
}

// Mutation testing runs only when asked (`pitest`); see docs/engineering/standards/mutation-testing.md.
pitest {
    pitestVersion = libs.versions.pitest.asProvider().get()
    junit5PluginVersion = libs.versions.pitest.junit5.plugin.get()
    targetClasses = listOf("io.taskmigo.query.*")
    targetTests = listOf("io.taskmigo.query.*UnitTest")
    // Architecture rules read the compiled classes, which mutation rewrites.
    excludedTestClasses = listOf("*ArchitectureUnitTest")
    threads = 2
    outputFormats = listOf("HTML", "XML")
    timestampedReports = false
}

description = "Taskmigo Query Filtering contracts, validation, and filterBy compilation"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    testImplementation(platform(libs.spring.modulith.bom))
    testImplementation(libs.spring.modulith.starter.test)
    testImplementation(libs.archunit.junit5)

    api(project(":modules:foundation:core"))
    implementation(project(":modules:internal:language"))

    testImplementation(platform(libs.spring.boot.bom))
    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("org.assertj:assertj-core")
}
