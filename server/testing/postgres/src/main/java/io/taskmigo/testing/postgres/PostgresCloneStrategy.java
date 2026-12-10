package io.taskmigo.testing.postgres;

import java.sql.SQLException;
import java.sql.Statement;
import org.springframework.core.env.Environment;

/// Selects the PostgreSQL database replacement strategy for the disposable fixture.
enum PostgresCloneStrategy {
    WAL_LOG("WAL_LOG", "copy"),
    FILE_COPY("FILE_COPY", "copy"),
    FILE_CLONE("FILE_COPY", "clone");

    private final String strategy;
    private final String fileCopyMethod;

    PostgresCloneStrategy(String strategy, String fileCopyMethod) {
        this.strategy = strategy;
        this.fileCopyMethod = fileCopyMethod;
    }

    static PostgresCloneStrategy configured(Environment environment) {
        return environment.getProperty("taskmigo.test.postgres.clone-strategy", PostgresCloneStrategy.class, WAL_LOG);
    }

    void configure(Statement statement) throws SQLException {
        if (this != WAL_LOG) {
            statement.execute("SET file_copy_method = '" + this.fileCopyMethod + "'");
        }
    }

    String createDatabaseSql(String database, String template) {
        return "CREATE DATABASE " + database + " TEMPLATE " + template + " STRATEGY " + this.strategy;
    }
}
