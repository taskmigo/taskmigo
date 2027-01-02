package io.taskmigo.email;

import io.taskmigo.architecture.OnionArchitectureRules;
import java.util.List;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/architecture")
@NullMarked
class EmailOnionArchitectureUnitTest {

    private static final OnionArchitectureRules.Context EMAIL = new OnionArchitectureRules.Context(
        "io.taskmigo.email",
        List.of("io.taskmigo.email..application.."),
        List.of("io.taskmigo.email..persistence.."),
        List.of("io.taskmigo.email..configuration.."),
        List.of("io.taskmigo.email..integration.."),
        List.of("io.taskmigo.email..integration..")
    );

    /**
     * Verifies that Email production dependencies point inward.
     *
     * Given: all production classes of the Email module.
     * Expect: domain, application, persistence and configuration satisfy the shared Onion rules.
     */
    @Test
    @DisplayName("keeps Email production dependencies inward")
    void shouldKeepEmailDependenciesInwardWhenCheckingModuleArchitecture() {
        // Act + Assert
        OnionArchitectureRules.checkProduction(EMAIL);
    }
}
