package io.taskmigo.migration.reconciliation.oauth;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcOperations;
import org.springframework.security.oauth2.server.authorization.client.JdbcRegisteredClientRepository;

/// Supplies the Authorization Server JDBC repository used by managed OAuth client provisioning.
@Configuration(proxyBeanMethods = false)
class OAuthClientPersistenceConfiguration {

    @Bean
    JdbcRegisteredClientRepository registeredClients(JdbcOperations jdbc) {
        return new JdbcRegisteredClientRepository(jdbc);
    }
}
