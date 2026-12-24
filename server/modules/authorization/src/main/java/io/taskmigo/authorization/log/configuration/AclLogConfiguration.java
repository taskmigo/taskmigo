package io.taskmigo.authorization.log.configuration;

import io.taskmigo.authorization.log.application.AclLogAttributeSource;
import io.taskmigo.authorization.log.application.AclLogQueryRepository;
import io.taskmigo.authorization.log.application.AclLogQueue;
import io.taskmigo.authorization.log.application.AclLogStore;
import io.taskmigo.authorization.log.application.DefaultAclLogMaintenance;
import io.taskmigo.authorization.log.application.DefaultAclLogService;
import io.taskmigo.authorization.log.application.RequestBodyReader;
import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver;
import io.taskmigo.authorization.request.application.service.StatementArtifactFactory;
import io.taskmigo.authorization.request.application.service.StatementAssessor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/// Wires the ACL log. Only a process that serves requests turns recording on; the others only maintain the log.
@Configuration(proxyBeanMethods = false)
class AclLogConfiguration {

    @Bean
    DefaultAclLogMaintenance aclLogMaintenance(AclLogStore store) {
        return new DefaultAclLogMaintenance(store);
    }

    @Bean
    DefaultAclLogService aclLogService(AclLogQueryRepository log) {
        return new DefaultAclLogService(log);
    }

    @Bean
    AclLogAttributeSource aclLogAttributeSource(AclLogQueryRepository log) {
        return new AclLogAttributeSource(log);
    }

    @Bean(initMethod = "start", destroyMethod = "stop")
    @ConditionalOnBooleanProperty("taskmigo.acl-log.recording")
    AclLogQueue aclLogQueue(
        EffectiveStatementSourceResolver effective,
        StatementArtifactFactory artifacts,
        ObjectAuthorizationSimulation objects,
        ObjectProvider<ObjectAttributeSource> attributes,
        RequestBodyReader bodies,
        AclLogStore store
    ) {
        return new AclLogQueue(
            effective,
            new StatementAssessor(artifacts, objects),
            objects,
            attributes.orderedStream().toList(),
            bodies,
            store
        );
    }
}
