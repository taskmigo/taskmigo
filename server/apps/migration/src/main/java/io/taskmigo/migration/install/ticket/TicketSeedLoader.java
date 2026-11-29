package io.taskmigo.migration.install.ticket;

import io.taskmigo.migration.resource.MigrationYamlReader;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;

/// Owns the first-install Ticket declarations and example option.
@Component
public final class TicketSeedLoader {

    private static final String PREFIX = "install/ticket/";

    private final MigrationYamlReader yaml;
    private final boolean examplesEnabled;

    public TicketSeedLoader(
        MigrationYamlReader yaml,
        @Value("${taskmigo.migration.init-first-ticket}") boolean examplesEnabled
    ) {
        this.yaml = yaml;
        this.examplesEnabled = examplesEnabled;
    }

    public TicketSeedDefinition load() {
        return new TicketSeedDefinition(
            this.yaml.readList(PREFIX + "fields.yaml", new TypeReference<>() {}),
            this.yaml.readList(PREFIX + "types.yaml", new TypeReference<>() {}),
            this.yaml.readList(PREFIX + "examples.yaml", new TypeReference<>() {})
        );
    }

    public boolean examplesEnabled() {
        return this.examplesEnabled;
    }
}
