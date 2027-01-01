/// Hosts the background-worker executable boundary and its runtime-owned background jobs.
///
/// Reusable business behavior remains in its owning module; Worker packages schedule and compose those published use
/// cases. Worker consumes the Identity User use cases, the retention of the ACL log, the purge of deleted comments and
/// email delivery, whose queue consumers and SMTP sender it hosts.
@ApplicationModule(
    allowedDependencies = {
        "identity :: user-use-cases",
        "audit :: context",
        "email",
        "email :: delivery-use-cases",
        "email :: email-runtime",
        "authorization :: log-use-cases",
        "ticket :: ticket-discussion-use-cases",
    }
)
@NullMarked
package io.taskmigo.worker;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
