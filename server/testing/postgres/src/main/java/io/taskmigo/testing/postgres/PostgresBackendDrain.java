package io.taskmigo.testing.postgres;

import java.sql.SQLException;
import java.sql.Statement;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import org.awaitility.Awaitility;
import org.awaitility.core.ConditionTimeoutException;

/// Drains the dedicated database after the application pool has been suspended and evicted.
/// Signal once and use short polling intervals instead of PostgreSQL's 100 ms termination polling.
final class PostgresBackendDrain {

    private static final String TARGET_BACKENDS =
        " FROM pg_stat_activity WHERE datname = '" + PostgresDatabaseReset.DATABASE + "'";
    private static final long WAIT_NANOS = TimeUnit.SECONDS.toNanos(1);
    private static final Duration POLL_INTERVAL = Duration.ofMillis(1);

    private PostgresBackendDrain() {}

    static long drain(Statement statement) throws SQLException {
        statement.setQueryTimeout(1);
        try {
            long started = System.nanoTime();
            long observed = signalBackends(statement);
            if (observed != 0) {
                awaitExit(statement, started);
            }
            return observed;
        } finally {
            statement.setQueryTimeout(0);
        }
    }

    private static long signalBackends(Statement statement) throws SQLException {
        try (var result = statement.executeQuery("SELECT pg_terminate_backend(pid, 0)" + TARGET_BACKENDS)) {
            long observed = 0;
            while (result.next()) {
                observed++;
            }
            return observed;
        }
    }

    private static void awaitExit(Statement statement, long started) throws SQLException {
        requireNotInterrupted();
        long remainingNanos = WAIT_NANOS - (System.nanoTime() - started);
        if (remainingNanos <= POLL_INTERVAL.toNanos()) {
            throw new SQLException("Timed out waiting for PostgreSQL database backends to exit");
        }
        try {
            Awaitility.dontCatchUncaughtExceptions()
                .pollInSameThread()
                .pollDelay(Duration.ZERO)
                .pollInterval(POLL_INTERVAL)
                .atMost(Duration.ofNanos(remainingNanos))
                .until(() -> backendsExited(statement));
        } catch (ConditionTimeoutException exception) {
            throw new SQLException("Timed out waiting for PostgreSQL database backends to exit", exception);
        }
    }

    private static boolean backendsExited(Statement statement) throws SQLException {
        requireNotInterrupted();
        try (var remaining = statement.executeQuery("SELECT count(*)" + TARGET_BACKENDS)) {
            if (!remaining.next()) {
                throw new SQLException("Missing PostgreSQL backend count");
            }
            boolean exited = remaining.getLong(1) == 0;
            requireNotInterrupted();
            return exited;
        }
    }

    private static void requireNotInterrupted() throws SQLException {
        if (Thread.currentThread().isInterrupted()) {
            throw new SQLException("Interrupted while waiting for PostgreSQL database backends to exit");
        }
    }
}
