package io.taskmigo.identity.configuration.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.identity.configuration.application.ConfigurationStore;
import io.taskmigo.identity.configuration.application.DefaultConfigurationService;
import io.taskmigo.identity.configuration.application.api.ConfigurationService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class ConfigurationApplicationConfiguration {

    @Bean
    ConfigurationService defaultConfigurationService(
        ConfigurationStore configurations,
        ObjectProvider<AuditRecorder> audits
    ) {
        return new DefaultConfigurationService(configurations, audits.getIfAvailable());
    }
}
