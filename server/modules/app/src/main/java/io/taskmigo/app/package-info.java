/// Owns installed apps: their manifests, versions and the pages that Statements make visible.
@ApplicationModule(
    allowedDependencies = {
        "foundation",
        "audit :: record",
        "audit :: model",
        "query",
        "jpaquery",
        "authorization :: object",
        "authorization :: jpa-query-binding",
    }
)
@NullMarked
package io.taskmigo.app;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
