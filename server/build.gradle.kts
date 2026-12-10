import com.diffplug.gradle.spotless.SpotlessExtension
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
