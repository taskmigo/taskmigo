package io.taskmigo.app.configuration;

import io.taskmigo.app.application.AppRepository;
import io.taskmigo.app.application.DefaultAppProvisioningService;
import io.taskmigo.app.application.DefaultAppService;
import io.taskmigo.app.application.api.AppProvisioningService;
import io.taskmigo.app.application.api.AppService;
import io.taskmigo.app.manifest.YamlAppManifestReader;
import io.taskmigo.audit.application.record.AuditRecorder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class AppConfiguration {

    @Bean
    AppService appService(AppRepository apps) {
        return new DefaultAppService(apps);
    }

    @Bean
    AppProvisioningService appProvisioningService(AppRepository apps, AuditRecorder audits) {
        return new DefaultAppProvisioningService(new YamlAppManifestReader(), apps, audits);
    }
}
