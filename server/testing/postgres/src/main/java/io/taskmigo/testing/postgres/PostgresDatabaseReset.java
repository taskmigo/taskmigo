package io.taskmigo.testing.postgres;

import com.zaxxer.hikari.HikariDataSource;
import java.sql.SQLException;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.testcontainers.postgresql.PostgreSQLContainer;

/// Restores a disposable PostgreSQL database from a sealed snapshot of the initialized Spring context.
public final class PostgresDatabaseReset implements AutoCloseable {

    static final String DATABASE = "resettable_test";
    private static final String TEMPLATE = "resettable_test_baseline";
    private static final Logger LOGGER = LoggerFactory.getLogger(PostgresDatabaseReset.class);

    private final PostgreSQLContainer postgres;
    private final HikariDataSource dataSource;
    private final PostgresCloneStrategy cloneStrategy;
    private final PostgresAdminSession adminSession;
    private boolean templateReady;

    PostgresDatabaseReset(
        PostgreSQLContainer postgres,
        HikariDataSource dataSource,
        PostgresCloneStrategy cloneStrategy
    ) {
        this.postgres = postgres;
        this.dataSource = dataSource;
        this.cloneStrategy = cloneStrategy;
        this.adminSession = new PostgresAdminSession(postgres, cloneStrategy);
    }

    /// Restores schema and data without replaying migrations or replacing the Spring context.
    public synchronized void reset() {
        long started = System.nanoTime();
        this.requireDisposableDatabase();
        var pool = Objects.requireNonNull(this.dataSource.getHikariPoolMXBean());
        pool.suspendPool();
        long suspended = System.nanoTime();
        long evicted;
        long prepared;
        long replaced;
        long evictedAgain;
        boolean capturedTemplate;
        ReplacementTiming replacement;
        try {
            if (pool.getActiveConnections() != 0) {
                throw new IllegalStateException("Cannot reset a database with borrowed connections");
            }

            pool.softEvictConnections();
            evicted = System.nanoTime();
            capturedTemplate = !this.templateReady;
            this.prepareTemplate();
            prepared = System.nanoTime();
            // The database used to capture the baseline is already in the required initial state.
            replacement = capturedTemplate ? new ReplacementTiming(0, 0, 0, 0, 0) : this.replaceDatabase();
            replaced = System.nanoTime();
            pool.softEvictConnections();
            evictedAgain = System.nanoTime();
        } catch (SQLException exception) {
            throw new IllegalStateException("Could not restore the disposable PostgreSQL database", exception);
        } finally {
            pool.resumePool();
        }
        long finished = System.nanoTime();
        LOGGER.info(
            "TASKMIGO_TEST_DATABASE_RESET_MS={}",
            capturedTemplate ? 0 : TimeUnit.NANOSECONDS.toMillis(evictedAgain - prepared)
        );
        LOGGER.info(
            "TASKMIGO_TEST_DATABASE_PHASES_US={},{},{},{},{},{},{},{},{},{},{},{}",
            micros(finished - started),
            capturedTemplate ? 1 : 0,
            micros(suspended - started),
            micros(evicted - suspended),
            micros(prepared - evicted),
            replacement.connectUs(),
            replacement.drainUs(),
            replacement.drainedBackends(),
            replacement.dropUs(),
            replacement.cloneUs(),
            micros(evictedAgain - replaced),
            micros(finished - evictedAgain)
        );
    }

    /// Releases the administrative session when the owning Spring context or benchmark closes.
    @Override
    public synchronized void close() throws SQLException {
        this.adminSession.close();
    }

    private void requireDisposableDatabase() {
        if (
            !this.postgres.isRunning() ||
            !DATABASE.equals(this.postgres.getDatabaseName()) ||
            !this.postgres.getJdbcUrl().equals(this.dataSource.getJdbcUrl()) ||
            !this.postgres.getUsername().equals(this.dataSource.getUsername()) ||
            !this.dataSource.isAllowPoolSuspension() ||
            this.dataSource.getMinimumIdle() != 0
        ) {
            throw new IllegalStateException("Reset requires the dedicated Testcontainers datasource and pool settings");
        }
    }

    private void prepareTemplate() throws SQLException {
        if (this.templateReady) {
            return;
        }

        long started = System.nanoTime();
        // Capture the actual initialized database, including any application startup fixtures.
        this.executeAdmin("ALTER DATABASE " + DATABASE + " WITH ALLOW_CONNECTIONS false");
        try {
            try (var statement = this.adminSession.openStatement()) {
                PostgresBackendDrain.drain(statement);
                statement.execute("CREATE DATABASE " + TEMPLATE + " TEMPLATE " + DATABASE);
                statement.execute("ALTER DATABASE " + TEMPLATE + " WITH ALLOW_CONNECTIONS false");
            }
        } finally {
            this.executeAdmin("ALTER DATABASE " + DATABASE + " WITH ALLOW_CONNECTIONS true");
        }
        this.templateReady = true;
        LOGGER.info("TASKMIGO_TEST_DATABASE_TEMPLATE_MS={}", elapsedMillis(started));
    }

    private ReplacementTiming replaceDatabase() throws SQLException {
        long started = System.nanoTime();
        try (var statement = this.adminSession.openStatement()) {
            long connected = System.nanoTime();
            long drainedBackends = PostgresBackendDrain.drain(statement);
            long drained = System.nanoTime();
            statement.execute("DROP DATABASE " + DATABASE + " WITH (FORCE)");
            long dropped = System.nanoTime();
            statement.execute(this.cloneStrategy.createDatabaseSql(DATABASE, TEMPLATE));
            return new ReplacementTiming(
                micros(connected - started),
                micros(drained - connected),
                drainedBackends,
                micros(dropped - drained),
                micros(System.nanoTime() - dropped)
            );
        }
    }

    private void executeAdmin(String... commands) throws SQLException {
        try (var statement = this.adminSession.openStatement()) {
            for (String command : commands) {
                statement.execute(command);
            }
        }
    }

    private static long elapsedMillis(long started) {
        return TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started);
    }

    private static long micros(long nanos) {
        return TimeUnit.NANOSECONDS.toMicros(nanos);
    }

    private record ReplacementTiming(long connectUs, long drainUs, long drainedBackends, long dropUs, long cloneUs) {}
}
