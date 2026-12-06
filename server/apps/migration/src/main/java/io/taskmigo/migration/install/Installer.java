package io.taskmigo.migration.install;

import java.util.List;
import org.springframework.stereotype.Component;

/// Executes the ordered first-install steps inside the coordinator's transaction.
@Component
public final class Installer {

    private final List<InstallationStep> steps;

    Installer(List<InstallationStep> steps) {
        this.steps = List.copyOf(steps);
    }

    public void install(InstallationContext context) {
        this.steps.forEach(step -> step.execute(context));
    }
}
