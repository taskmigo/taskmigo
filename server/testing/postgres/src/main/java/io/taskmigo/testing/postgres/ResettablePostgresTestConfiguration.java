package io.taskmigo.testing.postgres;

import com.zaxxer.hikari.HikariDataSource;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.testcontainers.postgresql.PostgreSQLContainer;

@TestConfiguration(proxyBeanMethods = false)
class ResettablePostgresTestConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres(Environment environment) {
        return PostgresTestStorage.configured(environment).createContainer();
    }

    @Bean
    PostgresDatabaseReset databaseReset(
        PostgreSQLContainer postgres,
        HikariDataSource dataSource,
        Environment environment
    ) {
        return new PostgresDatabaseReset(postgres, dataSource, PostgresCloneStrategy.configured(environment));
    }
}
