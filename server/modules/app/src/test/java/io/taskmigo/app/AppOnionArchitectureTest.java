package io.taskmigo.app;

import io.taskmigo.architecture.OnionArchitectureRules;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class AppOnionArchitectureTest {

    private static final OnionArchitectureRules.Context APP = new OnionArchitectureRules.Context(
        "io.taskmigo.app",
        List.of("io.taskmigo.app.application.."),
        List.of("io.taskmigo.app.persistence.."),
        List.of("io.taskmigo.app.configuration.."),
        List.of("io.taskmigo.app.manifest..", "tools.jackson.."),
        List.of("io.taskmigo.app.manifest..", "tools.jackson..")
    );

    @Test
    @DisplayName("keeps App production dependencies inward")
    void shouldKeepAppProductionDependenciesInward() {
        OnionArchitectureRules.checkProduction(APP);
    }

    @Test
    @DisplayName("keeps App tactical tests isolated from outward implementations")
    void shouldKeepAppTacticalTestsIsolated() {
        OnionArchitectureRules.checkTacticalTests(APP);
    }
}
