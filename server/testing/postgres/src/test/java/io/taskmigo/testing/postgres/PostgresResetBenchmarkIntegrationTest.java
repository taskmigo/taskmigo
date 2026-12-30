package io.taskmigo.testing.postgres;

import static org.assertj.core.api.Assertions.assertThat;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.postgresql.PostgreSQLContainer;

/// Opt-in, same-runner comparison using the production Flyway schema and the actual reset fixture.
@Tag("feature/tooling")
class PostgresResetBenchmarkIntegrationTest {

    private static final Logger LOGGER = LoggerFactory.getLogger(PostgresResetBenchmarkIntegrationTest.class);
    private static final int WARMUP_RESETS = 5;
    private static final int MEASURED_RESETS = 20;

    /// Verifies that each storage and cloning variant restores the canonical baseline while collecting timings.
    ///
    /// Given: two counterbalanced rounds of volume WAL_LOG and three tmpfs cloning variants with identical Flyway migrations,
    /// pool settings, mutation and reset operations.
    /// Expect: every reset restores the default retention value, and timings are reported without
    /// treating machine-dependent latency as a test assertion.
    @Test
    @DisplayName("compares storage and cloning variants while restoring the migrated baseline")
    void shouldRestoreBaselineWhenComparingCloningStrategies() throws Exception {
        // Arrange + Act + Assert: reverse the order in the second round.
        measure(PostgresTestStorage.VOLUME, PostgresCloneStrategy.WAL_LOG, 1);
        measure(PostgresTestStorage.TMPFS, PostgresCloneStrategy.WAL_LOG, 1);
        measure(PostgresTestStorage.TMPFS, PostgresCloneStrategy.FILE_COPY, 1);
        measure(PostgresTestStorage.TMPFS, PostgresCloneStrategy.FILE_CLONE, 1);
        measure(PostgresTestStorage.TMPFS, PostgresCloneStrategy.FILE_CLONE, 2);
        measure(PostgresTestStorage.TMPFS, PostgresCloneStrategy.FILE_COPY, 2);
        measure(PostgresTestStorage.TMPFS, PostgresCloneStrategy.WAL_LOG, 2);
        measure(PostgresTestStorage.VOLUME, PostgresCloneStrategy.WAL_LOG, 2);
    }

    private static void measure(
        PostgresTestStorage storage,
        PostgresCloneStrategy strategy,
        int round
    ) throws Exception {
        long started = System.nanoTime();
        try (var postgres = storage.createContainer()) {
            postgres.start();
            String filesystem = execute(postgres, "stat", "-f", "-c", "%T", "/var/lib/postgresql");
            if (storage == PostgresTestStorage.TMPFS) {
                assertThat(filesystem).isEqualTo("tmpfs");
            } else {
                assertThat(filesystem).isNotEqualTo("tmpfs");
            }

            var config = new HikariConfig();
            config.setJdbcUrl(postgres.getJdbcUrl());
            config.setUsername(postgres.getUsername());
            config.setPassword(postgres.getPassword());
            config.setAllowPoolSuspension(true);
            config.setMinimumIdle(0);
            try (
                var dataSource = new HikariDataSource(config);
                var reset = new PostgresDatabaseReset(postgres, dataSource, strategy)
            ) {
                Flyway.configure().dataSource(dataSource).load().migrate();
                var jdbc = new JdbcTemplate(dataSource);
                long baselineBytes = Objects.requireNonNull(
                    jdbc.queryForObject("select pg_database_size(current_database())", Long.class)
                );
                long setupUs = elapsedMicros(started);

                // Capture must retain the original database; later resets must replace it.
                long initialOid = databaseOid(jdbc);
                reset.reset();
                assertThat(databaseOid(jdbc)).isEqualTo(initialOid);
                for (int sample = 1 - WARMUP_RESETS; sample <= MEASURED_RESETS; sample++) {
                    jdbc.update(
                        "update application_configuration set configuration_value = 'P1D' where configuration_key = 'retention.user'"
                    );
                    long resetStarted = System.nanoTime();
                    reset.reset();
                    long resetUs = elapsedMicros(resetStarted);
                    long reconnectStarted = System.nanoTime();
                    var retention = jdbc.queryForObject(
                        "select configuration_value from application_configuration where configuration_key = 'retention.user'",
                        String.class
                    );
                    long reconnectUs = elapsedMicros(reconnectStarted);
                    assertThat(retention).isEqualTo("P30D");
                    if (sample == 1 - WARMUP_RESETS) {
                        assertThat(databaseOid(jdbc)).isNotEqualTo(initialOid);
                    }
                    if (sample > 0) {
                        LOGGER.info(
                            "TASKMIGO_POSTGRES_BENCHMARK_SAMPLE={},{},{},{},{},{}",
                            storage,
                            strategy,
                            round,
                            sample,
                            resetUs,
                            reconnectUs
                        );
                    }
                }

                long allocatedKib = Long.parseLong(
                    execute(postgres, "du", "-sk", "/var/lib/postgresql").split("\\s+")[0]
                );
                var peak = postgres.execInContainer("cat", "/sys/fs/cgroup/memory.peak");
                long peakBytes = peak.getExitCode() == 0 ? Long.parseLong(peak.getStdout().strip()) : -1;
                LOGGER.info(
                    "TASKMIGO_POSTGRES_BENCHMARK_CONTAINER={},{},{},{},{},{},{},{}",
                    storage,
                    strategy,
                    round,
                    setupUs,
                    baselineBytes,
                    allocatedKib,
                    peakBytes,
                    filesystem
                );
            }
        }
    }

    private static long databaseOid(JdbcTemplate jdbc) {
        return Objects.requireNonNull(
            jdbc.queryForObject("select oid::bigint from pg_database where datname = current_database()", Long.class)
        );
    }

    private static String execute(PostgreSQLContainer postgres, String... command) throws Exception {
        var result = postgres.execInContainer(command);
        assertThat(result.getExitCode()).as("container diagnostic command %s", command[0]).isZero();
        return result.getStdout().strip();
    }

    private static long elapsedMicros(long started) {
        return TimeUnit.NANOSECONDS.toMicros(System.nanoTime() - started);
    }
}
