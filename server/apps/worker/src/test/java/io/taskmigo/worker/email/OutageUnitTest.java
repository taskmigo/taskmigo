package io.taskmigo.worker.email;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.SQLException;
import java.util.stream.Stream;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Named;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.TransactionSystemException;

@Tag("feature/email")
@NullMarked
class OutageUnitTest {

    /**
     * Verifies which failures use up the delivery limit of a message.
     *
     * Given: a failure of a claim.
     * Expect: an unreachable or overloaded database is an outage, and anything else counts against the message.
     */
    @ParameterizedTest
    @MethodSource("failures")
    @Tag("requirement:EMAIL-FR-0006")
    @DisplayName("tells a database outage from a message that cannot be processed")
    void shouldRecognizeOutageWhenClaimFails(Throwable failure, boolean outage) {
        // Act and assert
        assertThat(Outage.caused(failure)).isEqualTo(outage);
    }

    static Stream<Arguments> failures() {
        return Stream.of(
            failure("no connection", new DataAccessResourceFailureException("x"), true),
            failure("slow database", new QueryTimeoutException("x"), true),
            failure("no transaction", new CannotCreateTransactionException("x"), true),
            failure("lost at commit", commit("08006"), true),
            failure("database stops at commit", commit("57P01"), true),
            failure("discarded connection", new IllegalStateException(new SQLException("Connection is closed")), true),
            failure("other failure without a state", new IllegalStateException(new SQLException("x")), false),
            failure("constraint at commit", commit("23505"), false),
            failure("broken data", new DataIntegrityViolationException("x"), false),
            failure("failing handler", new IllegalStateException("x"), false)
        );
    }

    private static Throwable commit(String state) {
        return new TransactionSystemException("commit", new RuntimeException(new SQLException("x", state)));
    }

    private static Arguments failure(String name, Throwable failure, boolean outage) {
        return Arguments.of(Named.of(name, failure), outage);
    }
}
