package io.taskmigo.migration.upgrade;

import io.taskmigo.migration.MigrationPlan;

import io.taskmigo.migration.history.MigrationHistory;
import java.util.List;
import java.util.TreeMap;
import java.util.regex.Pattern;
import org.flywaydb.core.api.MigrationVersion;
import org.springframework.stereotype.Component;

/// Runs pending historical data changes in numeric version order, or baselines them for fresh installs.
@Component
public final class UpgradeExecutor {

    private static final Pattern ID = Pattern.compile("(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)-[0-9]{3}");

    private final List<RegisteredStep> steps;
    private final MigrationHistory history;

    UpgradeExecutor(List<UpgradeStep> steps, MigrationHistory history) {
        this.history = history;
        TreeMap<MigrationVersion, RegisteredStep> ordered = new TreeMap<>();
        for (UpgradeStep step : steps) {
            String id = step.id();
            if (id.length() > 100 || !ID.matcher(id).matches() || id.endsWith("-000")) {
                throw new IllegalArgumentException("Invalid upgrade step ID: " + id);
            }
            var version = MigrationVersion.fromVersion(id.replace('-', '.'));
            if (ordered.putIfAbsent(version, new RegisteredStep(id, step)) != null) {
                throw new IllegalArgumentException("Duplicate upgrade step ID: " + id);
            }
        }
        this.steps = List.copyOf(ordered.values());
    }

    public void executePending(MigrationPlan plan) {
        for (RegisteredStep step : this.steps) {
            if (!this.history.contains(step.id())) {
                step.implementation().execute(plan);
                this.history.recordApplied(step.id());
            }
        }
    }

    public void baseline() {
        for (RegisteredStep step : this.steps) {
            this.history.recordBaseline(step.id());
        }
    }

    private record RegisteredStep(String id, UpgradeStep implementation) {}
}
