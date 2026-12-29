/// Owns Identity resources and their trusted persistence integrations.
@ApplicationModule(
    allowedDependencies = {
        "foundation",
        "audit :: append",
        "audit :: context",
        "audit :: record",
        "audit :: events",
        "audit :: model",
        "audit :: privacy",
        "jpaquery",
        "query",
        "query :: model",
        "authorization :: access-scope-use-cases",
        "authorization :: core",
        "authorization :: delegation",
        "authorization :: delegation-use-cases",
        "authorization :: log-use-cases",
        "authorization :: object",
        "authorization :: object-model",
        "authorization :: provisioning-use-cases",
        "authorization :: subject-resolution",
        "authorization :: subject",
        "authorization :: subject-use-cases",
        "organization :: organization-model",
        "organization :: organization-use-cases",
    }
)
@NullMarked
package io.taskmigo.identity;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
