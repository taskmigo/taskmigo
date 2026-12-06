package io.taskmigo.migration;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/// Spring Boot startup adapter; the migration flow is defined in MigrationPipeline.
@Component
final class MigrationStartupRunner implements ApplicationRunner {

    private final MigrationPipeline migration;

    MigrationStartupRunner(MigrationPipeline migration) {
        this.migration = migration;
    }

    @Override
    public void run(ApplicationArguments arguments) {
        this.migration.migrate();
    }
}
