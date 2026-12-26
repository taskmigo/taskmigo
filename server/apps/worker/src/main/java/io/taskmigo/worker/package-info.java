/// Hosts the background-worker executable boundary and its runtime-owned background jobs.
///
/// Reusable business behavior remains in its owning module; Worker packages schedule and compose those published use
/// cases. Worker consumes only the Identity User use cases, the retention of the ACL log and the purge of
/// deleted comments.
@ApplicationModule(
    allowedDependencies = {
        "identity :: user-use-cases",
        "audit :: context",
        "authorization :: log-use-cases",
        "ticket :: ticket-discussion-use-cases",
    }
)
@NullMarked
package io.taskmigo.worker;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
