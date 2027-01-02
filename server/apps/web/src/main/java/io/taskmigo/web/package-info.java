/// Hosts the web executable application's API, Security/session, and OAuth runtime integration.
@ApplicationModule(
    allowedDependencies = {
        "foundation",
        "audit :: context",
        "email",
        "email :: delivery-use-cases",
        "email :: mail-server-use-cases",
        "email :: test-send-use-cases",
        "audit :: model",
        "audit :: query",
        "query",
        "authorization :: access-scope-use-cases",
        "authorization :: core",
        "authorization :: delegation",
        "authorization :: log",
        "authorization :: log-use-cases",
        "authorization :: object",
        "authorization :: object-use-cases",
        "authorization :: object-target-resolution",
        "authorization :: request",
        "authorization :: request-use-cases",
        "authorization :: role",
        "authorization :: role-use-cases",
        "authorization :: statement",
        "authorization :: statement-use-cases",
        "authorization :: ui",
        "authorization :: ui-use-cases",
        "identity :: user",
        "identity :: user-use-cases",
        "identity :: group",
        "identity :: group-use-cases",
        "identity :: membership-use-cases",
        "identity :: affiliation",
        "identity :: affiliation-use-cases",
        "identity :: configuration",
        "identity :: configuration-use-cases",
        "organization :: organization-model",
        "organization :: organization-use-cases",
        "eav :: schema-model",
        "eav :: schema-use-cases",
        "ticket :: ticket-use-cases",
        "ticket :: ticket-discussion-use-cases",
        "ticket :: ticket-field-use-cases",
        "ticket :: ticket-type-use-cases",
        "ticket :: ticket-type-model",
    }
)
@NullMarked
package io.taskmigo.web;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
