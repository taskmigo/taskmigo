package io.taskmigo.testing.postgres;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import org.jspecify.annotations.Nullable;
import org.testcontainers.postgresql.PostgreSQLContainer;

/// Owns a lazy, context-scoped administrative session outside the resettable database.
/// A failed DDL operation is never retried transparently.
final class PostgresAdminSession implements AutoCloseable {

    private final PostgreSQLContainer postgres;
    private final PostgresCloneStrategy cloneStrategy;
    private @Nullable Connection connection;
    private boolean closed;

    PostgresAdminSession(PostgreSQLContainer postgres, PostgresCloneStrategy cloneStrategy) {
        this.postgres = postgres;
        this.cloneStrategy = cloneStrategy;
    }

    Statement openStatement() throws SQLException {
        if (this.closed) {
            throw new IllegalStateException("The PostgreSQL administrative session is closed");
        }

        var existing = this.connection;
        if (existing != null) {
            return existing.createStatement();
        }

        var opened = DriverManager.getConnection(
            this.postgres.getJdbcUrl().replace("/" + PostgresDatabaseReset.DATABASE, "/postgres"),
            this.postgres.getUsername(),
            this.postgres.getPassword()
        );
        try {
            try (var statement = opened.createStatement()) {
                this.cloneStrategy.configure(statement);
            }
            this.connection = opened;
            return opened.createStatement();
        } catch (SQLException | RuntimeException exception) {
            try {
                opened.close();
            } catch (SQLException closeFailure) {
                exception.addSuppressed(closeFailure);
            }
            this.connection = null;
            throw exception;
        }
    }

    @Override
    public void close() throws SQLException {
        this.closed = true;
        var existing = this.connection;
        this.connection = null;
        if (existing != null) {
            existing.close();
        }
    }
}
