package io.taskmigo.foundation.spring;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.LoggerContext;
import io.opentelemetry.api.OpenTelemetry;
import io.opentelemetry.instrumentation.logback.appender.v1_0.OpenTelemetryAppender;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;

/// Sends application logs, joined to the active trace, to the OTLP log exporter that Spring Boot configures.
///
/// Spring Boot provides the exporter but no bridge from Logback. The bridge exists only while
/// `management.logging.export.otlp.enabled` is `true`, which the CI diagnostics deployment sets.
@AutoConfiguration(
    afterName = "org.springframework.boot.opentelemetry.autoconfigure.OpenTelemetrySdkAutoConfiguration"
)
@ConditionalOnProperty("management.logging.export.otlp.enabled")
public class LogExportAutoConfiguration {

    /// Attaches the bridge to the root logger for the lifetime of the application context.
    @Bean
    @ConditionalOnBean(OpenTelemetry.class)
    LogExport logExport(OpenTelemetry openTelemetry) {
        return new LogExport(openTelemetry);
    }

    static final class LogExport implements DisposableBean {

        private final OpenTelemetryAppender appender = new OpenTelemetryAppender();
        private final Logger root;

        LogExport(OpenTelemetry openTelemetry) {
            LoggerContext context = (LoggerContext) LoggerFactory.getILoggerFactory();
            this.root = context.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
            this.appender.setContext(context);
            this.appender.setOpenTelemetry(openTelemetry);
            this.appender.start();
            this.root.addAppender(this.appender);
        }

        @Override
        public void destroy() {
            this.root.detachAppender(this.appender);
            this.appender.stop();
        }
    }
}
