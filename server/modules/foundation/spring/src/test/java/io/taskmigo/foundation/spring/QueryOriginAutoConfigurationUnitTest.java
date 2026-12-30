package io.taskmigo.foundation.spring;

import static org.assertj.core.api.Assertions.assertThat;

import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationFilter;
import java.util.Objects;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

@Tag("feature/platform")
class QueryOriginAutoConfigurationUnitTest {

    private final ApplicationContextRunner contexts = new ApplicationContextRunner().withConfiguration(
        AutoConfigurations.of(QueryOriginAutoConfiguration.class)
    );

    @Test
    @DisplayName("query call paths stay off unless diagnostics ask for them")
    void shouldStayOffUnlessDiagnosticsAskForIt() {
        this.contexts.run(context -> assertThat(context).doesNotHaveBean(ObservationFilter.class));
    }

    @Test
    @DisplayName("diagnostics name the application call path of queries only")
    void shouldNameTheApplicationCallPathOfQueriesOnly() {
        this.contexts.withPropertyValues("taskmigo.diagnostics.code-origin=true").run(context -> {
            ObservationFilter filter = context.getBean(ObservationFilter.class);
            Observation.Context query = new Observation.Context();
            query.setName("jdbc.query");
            Observation.Context other = new Observation.Context();
            other.setName("http.server.requests");

            assertThat(
                Objects.requireNonNull(filter.map(query).getHighCardinalityKeyValue("code.stacktrace")).getValue()
            ).startsWith("foundation.spring.QueryOriginAutoConfigurationUnitTest.");
            assertThat(filter.map(other).getHighCardinalityKeyValue("code.stacktrace")).isNull();
        });
    }
}
