package io.taskmigo.foundation.spring;

import static org.assertj.core.api.Assertions.assertThat;

import io.opentelemetry.api.trace.Span;
import io.opentelemetry.context.Scope;
import io.opentelemetry.sdk.OpenTelemetrySdk;
import io.opentelemetry.sdk.logs.SdkLoggerProvider;
import io.opentelemetry.sdk.logs.export.SimpleLogRecordProcessor;
import io.opentelemetry.sdk.testing.exporter.InMemoryLogRecordExporter;
import io.opentelemetry.sdk.trace.SdkTracerProvider;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class LogExportAutoConfigurationTest {

    private final InMemoryLogRecordExporter exporter = InMemoryLogRecordExporter.create();

    private final OpenTelemetrySdk openTelemetry = OpenTelemetrySdk.builder()
        .setTracerProvider(SdkTracerProvider.builder().build())
        .setLoggerProvider(
            SdkLoggerProvider.builder().addLogRecordProcessor(SimpleLogRecordProcessor.create(this.exporter)).build()
        )
        .build();

    private final ApplicationContextRunner context = new ApplicationContextRunner()
        .withConfiguration(AutoConfigurations.of(LogExportAutoConfiguration.class))
        .withBean(OpenTelemetrySdk.class, () -> this.openTelemetry);

    @Test
    @DisplayName("exports a log with its exception and the active trace only while the context runs")
    void shouldExportLogWithActiveTraceWhenEnabled() {
        this.context
            .withPropertyValues("management.logging.export.otlp.enabled=true")
            .run(application -> {
                Span span = this.openTelemetry.getTracer("test").spanBuilder("request").startSpan();
                try (Scope _ = span.makeCurrent()) {
                    LoggerFactory.getLogger("sample").error("Request failed", new IllegalStateException("boom"));
                }
                assertThat(this.exporter.getFinishedLogRecordItems())
                    .filteredOn(record -> "sample".equals(record.getInstrumentationScopeInfo().getName()))
                    .singleElement()
                    .satisfies(record -> {
                        assertThat(record.getSpanContext()).isEqualTo(span.getSpanContext());
                        assertThat(record.getAttributes().asMap().values()).contains("boom");
                    });
            });

        this.exporter.reset();
        LoggerFactory.getLogger("sample").error("After close");
        assertThat(this.exporter.getFinishedLogRecordItems()).isEmpty();
    }

    @Test
    @DisplayName("attaches nothing by default")
    void shouldNotExportLogsByDefault() {
        this.context.run(application ->
            assertThat(application).doesNotHaveBean(LogExportAutoConfiguration.LogExport.class)
        );
    }
}
