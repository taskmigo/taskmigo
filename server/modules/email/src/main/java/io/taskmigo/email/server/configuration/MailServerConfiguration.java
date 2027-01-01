package io.taskmigo.email.server.configuration;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.email.secret.SecretKeyRing;
import io.taskmigo.email.server.application.DefaultMailServerService;
import io.taskmigo.email.server.application.MailServerChangeListener;
import io.taskmigo.email.server.application.MailServerRepository;
import io.taskmigo.email.server.application.api.MailServerService;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class MailServerConfiguration {

    @Bean
    MailServerService mailServerService(
        MailServerRepository configurations,
        SecretKeyRing keys,
        AccessInventory access,
        List<MailServerChangeListener> listeners,
        AuditRecorder audits
    ) {
        return new DefaultMailServerService(configurations, keys, access, listeners, audits);
    }
}
