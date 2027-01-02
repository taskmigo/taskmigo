/// Owns outgoing email: the Instance mail server, delivery records, their queues and the test send.
///
/// Features ask for a delivery through the published contracts and implement an `EmailHandler`. This module depends on
/// no feature.
@ApplicationModule(
    allowedDependencies = {
        "foundation",
        "foundation :: health",
        "audit :: context",
        "audit :: model",
        "audit :: record",
        "authorization :: core",
        "authorization :: delegation-use-cases",
        "authorization :: jpa-query-binding",
        "authorization :: request",
        "authorization :: request-use-cases",
        "authorization :: object",
        "authorization :: object-use-cases",
        "identity :: user",
        "identity :: user-use-cases",
        "jpaquery",
        "query",
    }
)
@NullMarked
package io.taskmigo.email;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
