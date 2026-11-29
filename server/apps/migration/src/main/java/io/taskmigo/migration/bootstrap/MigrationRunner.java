package io.taskmigo.migration.bootstrap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/// Runs installation reconciliation once when the migration application starts.
@Component
final class MigrationRunner implements ApplicationRunner {

    private final MigrationResourceLoader resources;
    private final MigrationCoordinator migration;

    private final boolean initFirstTicket;

    MigrationRunner(
        MigrationResourceLoader resources,
        MigrationCoordinator migration,
        @Value("${taskmigo.migration.init-first-ticket}") boolean initFirstTicket
    ) {
        this.resources = resources;
        this.migration = migration;
        this.initFirstTicket = initFirstTicket;
    }

    @Override
    public void run(ApplicationArguments arguments) {
        this.migration.migrate(this.resources.load(), this.initFirstTicket);
    }
}
