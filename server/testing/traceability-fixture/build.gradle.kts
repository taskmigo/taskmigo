plugins {
    java
}

description = "Fixed Test Case references that the discovery check lists"

// The discovery check adds a tag that JUnit rejects, and expects discovery to fail.
if (providers.gradleProperty("traceabilityRejectedTag").isPresent) {
    sourceSets.test { java.srcDir("src/rejected/java") }
}

dependencies {
    testImplementation(platform(libs.spring.boot.bom))
    testImplementation("org.junit.jupiter:junit-jupiter")
}
