import org.gradle.api.plugins.quality.Checkstyle

plugins {
    `java-library`
    antlr
}

tasks.generateGrammarSource {
    arguments.addAll(listOf("-visitor", "-package", "io.taskmigo.language.antlr"))
}

// Both targets use the same grammar and the ANTLR version catalog.
val clientGrammar = layout.projectDirectory.file(
    "src/main/antlr/io/taskmigo/language/antlr/EmbeddedLanguage.g4",
)
val clientLexerOutput = layout.buildDirectory.dir("generated-client-lexer")

tasks.register<JavaExec>("generateClientLexer") {
    group = "generation"
    description = "Generate the browser lexer and parser from the canonical grammar"
    classpath = configurations.antlr.get()
    mainClass.set("org.antlr.v4.Tool")
    workingDir(clientGrammar.asFile.parentFile)
    inputs.file(clientGrammar)
    outputs.dir(clientLexerOutput)
    args(
        "-Dlanguage=JavaScript", "-no-listener", "-no-visitor", "-Xexact-output-dir",
        "-o", clientLexerOutput.get().asFile.absolutePath, clientGrammar.asFile.name,
    )
}

spotless {
    java {
        targetExclude("build/generated-src/**")
    }
}

tasks.withType<Checkstyle>().configureEach {
    exclude("**/build/generated-src/**")
    exclude("**/EmbeddedLanguage*.java")
}

configurations.runtimeClasspath {
    exclude(group = "org.antlr", module = "antlr4")
    exclude(group = "org.antlr", module = "ST4")
    exclude(group = "org.antlr", module = "antlr-runtime")
    exclude(group = "org.abego.treelayout", module = "org.abego.treelayout.core")
    exclude(group = "com.ibm.icu", module = "icu4j")
}

configurations.runtimeElements {
    exclude(group = "org.antlr", module = "antlr4")
    exclude(group = "org.antlr", module = "ST4")
    exclude(group = "org.antlr", module = "antlr-runtime")
    exclude(group = "org.abego.treelayout", module = "org.abego.treelayout.core")
    exclude(group = "com.ibm.icu", module = "icu4j")
}

description = "Taskmigo Language"

dependencies {
    compileOnly(platform(libs.spring.modulith.bom))
    compileOnly(libs.spring.modulith.starter.core)
    testImplementation(platform(libs.spring.modulith.bom))
    testImplementation(libs.spring.modulith.starter.test)

    implementation(libs.antlr.runtime)
    implementation(platform(libs.guava.bom))
    implementation(libs.guava)
    antlr(libs.antlr.tool)
    testImplementation(platform(libs.spring.boot.bom))
    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("org.assertj:assertj-core")
    testImplementation(libs.archunit.junit5)
}
