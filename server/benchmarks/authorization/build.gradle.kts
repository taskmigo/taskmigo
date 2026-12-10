import org.gradle.api.artifacts.component.ProjectComponentIdentifier

plugins {
    java
    alias(libs.plugins.jmh)
}

description = "JMH benchmarks for the Taskmigo Language compiler"

dependencies {
    jmhImplementation(project(":modules:internal:language"))
    testImplementation(platform(libs.spring.boot.bom))
}

jmh {
    jmhVersion = "1.37"
}

// Keep CI's independent source scopes honest when the benchmark graph changes.
val benchmarkPath = project.path
val benchmarkClasspaths = listOf("jmhCompileClasspath", "jmhRuntimeClasspath").map { configurations.getByName(it) }
val verifyCiBenchmarkDependencies = tasks.register("verifyCiBenchmarkDependencies") {
    doLast {
        val actual = benchmarkClasspaths.flatMap { classpath ->
            classpath.incoming.resolutionResult.allComponents.mapNotNull { component ->
                (component.id as? ProjectComponentIdentifier)?.projectPath
            }
        }.toSet() - benchmarkPath
        val expected = setOf(":modules:internal:language")
        check(actual == expected) {
            "Benchmark project dependencies changed: expected $expected, resolved $actual. " +
                "Update .github/ci/filters.yaml and its change-impact fixtures together."
        }
    }
}

tasks.named("jmhJar") {
    dependsOn(verifyCiBenchmarkDependencies)
}
