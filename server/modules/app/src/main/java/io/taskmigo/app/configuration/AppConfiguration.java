package io.taskmigo.app.configuration;

import io.taskmigo.app.application.AppRepository;
import io.taskmigo.app.application.AppSourceReader;
import io.taskmigo.app.application.DefaultAppProvisioningService;
import io.taskmigo.app.application.DefaultAppService;
import io.taskmigo.app.application.api.AppProvisioningService;
import io.taskmigo.app.application.api.AppService;
import io.taskmigo.app.source.YamlAppSourceReader;
import io.taskmigo.audit.application.record.AuditRecorder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class AppConfiguration {

    @Bean
    AppSourceReader appSourceReader() {
        return new YamlAppSourceReader();
    }

    @Bean
    AppService appService(AppRepository apps, AppSourceReader reader) {
        return new DefaultAppService(apps, reader);
    }

    @Bean
    AppProvisioningService appProvisioningService(AppSourceReader reader, AppRepository apps, AuditRecorder audits) {
        return new DefaultAppProvisioningService(reader, apps, audits);
    }
}
