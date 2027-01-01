package io.taskmigo.worker.email;

import java.sql.SQLException;
import java.sql.SQLRecoverableException;
import java.sql.SQLTransientException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.transaction.CannotCreateTransactionException;

/// Tells whether a failure is the database being unreachable or overloaded, which is not the fault of a message.
final class Outage {

    /// SQL states of a lost connection (08), of exhausted resources (53) and of a server that stops or fails over
    /// (57P).
    private static final String[] SQL_STATES = { "08", "53", "57P" };

    private Outage() {}

    static boolean caused(Throwable failure) {
        Throwable cause = failure;
        for (int depth = 0; cause != null && depth < 20; depth++) {
            if (
                cause instanceof TransientDataAccessException ||
                cause instanceof DataAccessResourceFailureException ||
                cause instanceof CannotCreateTransactionException ||
                cause instanceof SQLTransientException ||
                cause instanceof SQLRecoverableException ||
                (cause instanceof SQLException database && isLost(database))
            ) {
                return true;
            }
            cause = cause.getCause();
        }
        return false;
    }

    private static boolean isLost(SQLException failure) {
        String state = failure.getSQLState();
        if (state == null) {
            // When a connection is lost inside a transaction, the failing rollback replaces the failure that broke it,
            // and all that is left is the pool's answer for the connection that it has discarded.
            return "Connection is closed".equals(failure.getMessage());
        }
        for (String prefix : SQL_STATES) {
            if (state.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }
}
