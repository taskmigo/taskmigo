package io.taskmigo.worker.retention;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/// Provides the production clock used by the retention job.
@Configuration(proxyBeanMethods = false)
class RetentionConfiguration {

    @Bean
    Clock retentionClock() {
        return Clock.systemUTC();
    }
}
