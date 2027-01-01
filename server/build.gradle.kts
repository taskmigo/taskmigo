import com.diffplug.gradle.spotless.SpotlessExtension
import groovy.json.JsonSlurper
import net.ltgt.gradle.errorprone.errorprone
import org.gradle.api.plugins.JavaPluginExtension
import org.gradle.api.plugins.quality.Checkstyle
import org.gradle.api.plugins.quality.CheckstyleExtension
import org.gradle.api.tasks.compile.JavaCompile
import org.gradle.api.tasks.testing.Test
import org.gradle.api.tasks.testing.logging.TestExceptionFormat
import org.gradle.jvm.toolchain.JavaLanguageVersion
import org.gradle.kotlin.dsl.dependencies
import org.gradle.kotlin.dsl.repositories

plugins {
    base
    id("io.taskmigo.internal-module-boundaries")
    // Keep shared plugin services on the root classloader for sibling projects.
    alias(libs.plugins.spring.boot) apply false
    alias(libs.plugins.errorprone) apply false
    alias(libs.plugins.spotless) apply false
}

extra["taskmigoRevision"] = providers.environmentVariable("TASKMIGO_BUILD_REVISION")
    .orElse(providers.environmentVariable("GITHUB_SHA"))
    .orElse("unknown")
    .get()

allprojects {
    group = "io.taskmigo"
    version = "0.1.0-SNAPSHOT"
}

subprojects {
    pluginManager.withPlugin("java") {
        pluginManager.apply("net.ltgt.errorprone")
        pluginManager.apply("checkstyle")
        pluginManager.apply("com.diffplug.spotless")

        repositories {
            mavenCentral()
        }

        extensions.configure<JavaPluginExtension> {
            toolchain {
                languageVersion = JavaLanguageVersion.of(26)
            }
        }

        dependencies {
            add("testRuntimeOnly", libs.junit.platform.launcher)
            add("testRuntimeOnly", libs.junit.platform.reporting)
            // Present only when CI collects execution evidence, so that no other run writes it.
            if (providers.gradleProperty("allureResults").isPresent) {
                add("testRuntimeOnly", libs.allure.junit.platform)
            }
            add("errorprone", libs.errorprone.core)
            add("errorprone", libs.nullaway)
        }

        extensions.configure<SpotlessExtension> {
            java {
                shortenFullyQualifiedTypes()
                importOrder()
                removeUnusedImports()
                cleanthat().sourceCompatibility("26")
            }
        }

        extensions.configure<CheckstyleExtension> {
            toolVersion = libs.versions.checkstyle.get()
            configFile = rootProject.file("config/checkstyle/checkstyle.xml")
        }

        tasks.withType<JavaCompile>().configureEach {
            options.errorprone {
                disableAllChecks.set(true)
                excludedPaths.set(".*/build/generated/.*")
                error(
                    "ClasspathShadowing",
                    "JSpecifyUnrecognizedAnnotationLocation",
                    "NullAway",
                    "RequireExplicitNullMarking",
                )
                option("NullAway:OnlyNullMarked", "true")
                option("NullAway:JSpecifyMode", "true")
                option("NullAway:JSpecifyExperimental", "true")
                option("NullAway:HandleTestAssertionLibraries", "true")
            }
        }

        // `-Pfeature=tickets,access` runs only the tests of these features of testing/features.json.
        val selected = providers.gradleProperty("feature").orNull?.split(",")?.map { it.trim() }.orEmpty()
        if (selected.isNotEmpty()) {
            val known = JsonSlurper().parse(rootProject.file("../testing/features.json")) as Map<*, *>
            // A filter that matches nothing succeeds, so a misspelled feature would pass without running a test.
            require(known.keys.containsAll(selected)) { "Unknown feature in $selected. Use one of ${known.keys}." }
        }

        tasks.withType<Test>().configureEach {
            useJUnitPlatform()
            if (providers.gradleProperty("taskmigoServerCi").isPresent) {
                // CI must execute the tests against the current runtime, not reuse results.
                outputs.doNotCacheIf("Server CI requires fresh test results") { true }
                outputs.upToDateWhen { false }
            }
            testLogging {
                exceptionFormat = TestExceptionFormat.FULL
            }
        }

        // CI sets the directory to collect execution evidence. See docs/engineering/standards/test-reporting.md.
        providers.gradleProperty("allureResults").orNull?.let { results ->
            tasks.withType<Test>().matching { it.name != "testCaseDiscovery" }.configureEach {
                systemProperty("allure.results.directory", rootProject.file(results).absolutePath)
            }
        }

        // A layer filter such as --tests '*IntegrationTest' meets modules that have no test of that layer. Other test
        // tasks select one class by name and must keep failing when it is gone.
        tasks.named<Test>("test") {
            filter.isFailOnNoMatchingTests = false
        }

        // Only the suite and its listing select features. Other test tasks run one class and must keep failing without it.
        tasks.withType<Test>().matching { it.name == "test" || it.name == "testCaseDiscovery" }.configureEach {
            if (selected.isNotEmpty()) {
                useJUnitPlatform { includeTags(*selected.map { "feature/$it" }.toTypedArray()) }
                // Most modules have no test of one feature.
                failOnNoDiscoveredTests = false
            }
        }

        // Lists the declared Test Case references of this module without running a test.
        // See docs/engineering/standards/test-traceability.md.
        val testSources = the<SourceSetContainer>()["test"]
        val discoveredTests = layout.buildDirectory.dir("test-case-discovery")
        tasks.register<Test>("testCaseDiscovery") {
            testClassesDirs = testSources.output.classesDirs
            classpath = testSources.runtimeClasspath
            systemProperty("junit.platform.execution.dryRun.enabled", "true")
            // JUnit ignores an invalid @Tag with only a warning, which would lose a reference silently. A dry run skips the
            // execution phase, where JUnit would report it, so discovery itself has to fail.
            systemProperty("junit.platform.discovery.issue.severity.critical", "warning")
            systemProperty("junit.platform.discovery.issue.failure.phase", "discovery")
            systemProperty("junit.platform.reporting.open.xml.enabled", "true")
            systemProperty(
                "junit.platform.reporting.output.dir",
                discoveredTests.get().asFile.absolutePath + "/{uniqueNumber}",
            )
            failOnNoDiscoveredTests = false
            reports.junitXml.required = false
            reports.html.required = false
            outputs.upToDateWhen { false }
            outputs.doNotCacheIf("The references have to be listed from the current tests") { true }
        }

        tasks.withType<Checkstyle>().configureEach {
            reports {
                xml.required.set(false)
                html.required.set(true)
            }
        }

        if (!pluginManager.hasPlugin("java-library")) {
            dependencies {
                add("compileOnly", libs.jspecify)
            }
        }

        rootProject.tasks.build {
            dependsOn(tasks.build)
        }
    }

    pluginManager.withPlugin("java-library") {
        dependencies {
            add("compileOnlyApi", libs.jspecify)
        }
    }
}
