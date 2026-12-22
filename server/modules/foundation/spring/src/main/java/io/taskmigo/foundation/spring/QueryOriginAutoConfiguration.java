package io.taskmigo.foundation.spring;

import io.micrometer.common.KeyValue;
import io.micrometer.observation.ObservationFilter;
import java.util.stream.Collectors;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;

/// Adds the application call path that issued a JDBC query to its observation, so a trace names the code to change.
///
/// Only class, method and line are recorded. Walking the stack costs time on every query, so this stays off unless
/// `taskmigo.diagnostics.code-origin` is `true`, which the CI diagnostics deployment sets.
@AutoConfiguration
@ConditionalOnProperty("taskmigo.diagnostics.code-origin")
public class QueryOriginAutoConfiguration {

    private static final String APPLICATION_PACKAGE = "io.taskmigo.";
    private static final int FRAME_LIMIT = 12;

    @Bean
    ObservationFilter queryOriginObservationFilter() {
        return context -> {
            if ("jdbc.query".equals(context.getName())) {
                context.addHighCardinalityKeyValue(KeyValue.of("code.stacktrace", callPath()));
            }
            return context;
        };
    }

    /// Application frames from the query outwards, without proxies and without this class.
    static String callPath() {
        return StackWalker.getInstance().walk(frames ->
            frames
                .filter(frame -> frame.getClassName().startsWith(APPLICATION_PACKAGE))
                .filter(frame -> !frame.getClassName().contains("$$"))
                .filter(frame -> !frame.getClassName().equals(QueryOriginAutoConfiguration.class.getName()))
                .limit(FRAME_LIMIT)
                .map(
                    frame ->
                        frame.getClassName().substring(APPLICATION_PACKAGE.length()) +
                        "." +
                        frame.getMethodName() +
                        ":" +
                        frame.getLineNumber()
                )
                .collect(Collectors.joining("\n"))
        );
    }
}
