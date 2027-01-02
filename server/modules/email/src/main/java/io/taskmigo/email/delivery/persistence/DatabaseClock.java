package io.taskmigo.email.delivery.persistence;

import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.stereotype.Component;

/// The current time of the database, which every process of an installation shares. It moves on inside a transaction,
/// so that a time read after waiting for a lock is not the time before the wait.
///
/// Retry times and deadlines are set and
/// compared with it, so that replicas with different clocks agree.
@Component
public class DatabaseClock {

    private final EntityManager entityManager;

    DatabaseClock(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    public Clock clock() {
        return new Clock() {
            @Override
            public Instant instant() {
                return DatabaseClock.this.entityManager
                    .createQuery("select function('clock_timestamp' as Instant)", Instant.class)
                    .getSingleResult();
            }

            @Override
            public ZoneId getZone() {
                return ZoneOffset.UTC;
            }

            @Override
            public Clock withZone(ZoneId zone) {
                throw new UnsupportedOperationException("Email works in UTC");
            }
        };
    }
}
