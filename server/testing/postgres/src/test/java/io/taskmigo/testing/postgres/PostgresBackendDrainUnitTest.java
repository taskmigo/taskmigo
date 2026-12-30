package io.taskmigo.testing.postgres;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.when;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/tooling")
class PostgresBackendDrainUnitTest {

    private static final String TARGET_BACKENDS =
        " FROM pg_stat_activity WHERE datname = '" + PostgresDatabaseReset.DATABASE + "'";
    private static final String SIGNAL = "SELECT pg_terminate_backend(pid, 0)" + TARGET_BACKENDS;
    private static final String COUNT = "SELECT count(*)" + TARGET_BACKENDS;

    /// Verifies that draining an empty database avoids unnecessary polling.
    ///
    /// Given: no remaining backends in the disposable database.
    /// Expect: only the signal query runs, the timeout is restored and zero backends are reported.
    @Test
    @DisplayName("avoids polling when there are no PostgreSQL backends to drain")
    void shouldSkipPollingWhenNoBackendsRemain() throws SQLException {
        // Arrange
        var statement = mock(Statement.class);
        var signals = mock(ResultSet.class);
        when(statement.executeQuery(SIGNAL)).thenReturn(signals);

        // Act
        long observed = PostgresBackendDrain.drain(statement);

        // Assert
        assertThat(observed).isZero();
        var order = inOrder(statement);
        order.verify(statement).setQueryTimeout(1);
        order.verify(statement).executeQuery(SIGNAL);
        order.verify(statement).setQueryTimeout(0);
        order.verifyNoMoreInteractions();
    }

    /// Verifies that a signaled backend can disappear after a subsequent check.
    ///
    /// Given: one backend initially remains and disappears after the first count.
    /// Expect: one signal, two count queries, and no repeated termination signal.
    @Test
    @DisplayName("waits for PostgreSQL backends without sending duplicate termination signals")
    void shouldPollWithoutResignalingWhenBackendIsStillExiting() throws SQLException {
        // Arrange
        var statement = mock(Statement.class);
        var signals = mock(ResultSet.class);
        var firstCount = mock(ResultSet.class);
        var secondCount = mock(ResultSet.class);
        when(statement.executeQuery(SIGNAL)).thenReturn(signals);
        when(signals.next()).thenReturn(true, false);
        when(statement.executeQuery(COUNT)).thenReturn(firstCount, secondCount);
        when(firstCount.next()).thenReturn(true);
        when(firstCount.getLong(1)).thenReturn(1L);
        when(secondCount.next()).thenReturn(true);
        when(secondCount.getLong(1)).thenReturn(0L);

        // Act
        long observed = PostgresBackendDrain.drain(statement);

        // Assert
        assertThat(observed).isEqualTo(1);
        var order = inOrder(statement);
        order.verify(statement).setQueryTimeout(1);
        order.verify(statement).executeQuery(SIGNAL);
        order.verify(statement, times(2)).executeQuery(COUNT);
        order.verify(statement).setQueryTimeout(0);
        order.verifyNoMoreInteractions();
    }

    /// Verifies that an interrupted drain fails and restores interrupt status.
    ///
    /// Given: one backend still exists when the polling thread is interrupted.
    /// Expect: a SQLException, preserved interrupt status and restored query timeout.
    @Test
    @DisplayName("preserves interruption and restores the timeout when PostgreSQL draining fails")
    void shouldPreserveInterruptWhenBackendDrainIsInterrupted() throws SQLException {
        // Arrange
        var statement = mock(Statement.class);
        var signals = mock(ResultSet.class);
        when(statement.executeQuery(SIGNAL)).thenReturn(signals);
        when(signals.next()).thenReturn(true, false);

        // Act + Assert
        Thread.currentThread().interrupt();
        try {
            assertThatThrownBy(() -> PostgresBackendDrain.drain(statement))
                .isInstanceOf(SQLException.class)
                .hasMessage("Interrupted while waiting for PostgreSQL database backends to exit");
            assertThat(Thread.currentThread().isInterrupted()).isTrue();
        } finally {
            Thread.interrupted();
        }

        var order = inOrder(statement);
        order.verify(statement).setQueryTimeout(1);
        order.verify(statement).executeQuery(SIGNAL);
        order.verify(statement).setQueryTimeout(0);
        order.verifyNoMoreInteractions();
    }
}
