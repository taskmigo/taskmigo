/// Owns the Access Control bounded context: authorization policy lifecycle, Roles, Statements, subject grants, and decisions.
@ApplicationModule(
    allowedDependencies = {
        "foundation",
        "foundation :: redaction",
        "audit :: record",
        "audit :: context",
        "audit :: events",
        "audit :: model",
        "organization :: organization-use-cases",
        "organization :: organization-model",
        "language",
        "language :: ast",
        "jpaquery",
        "query",
        "query :: model",
    }
)
@NullMarked
package io.taskmigo.authorization;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
