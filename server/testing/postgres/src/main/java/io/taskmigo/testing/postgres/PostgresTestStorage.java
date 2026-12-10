package io.taskmigo.testing.postgres;

import java.util.Map;
import org.springframework.core.env.Environment;
import org.testcontainers.postgresql.PostgreSQLContainer;

/// Storage variants for disposable PostgreSQL fixtures; volume remains the portable local default.
enum PostgresTestStorage {
    VOLUME,
    TMPFS;

    static PostgresTestStorage configured(Environment environment) {
        return environment.getProperty("taskmigo.test.postgres.storage", PostgresTestStorage.class, VOLUME);
    }

    PostgreSQLContainer createContainer() {
        var postgres = new PostgreSQLContainer("postgres:18.4-alpine");
        postgres.withDatabaseName(PostgresDatabaseReset.DATABASE);
        if (this == TMPFS) {
            // PostgreSQL 18+ uses a versioned PGDATA directory below this mount.
            postgres.withTmpFs(Map.of("/var/lib/postgresql", "rw,size=512m"));
        }
        return postgres;
    }
}
