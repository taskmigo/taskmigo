/// Owns Organization and Project business identities and their scope ownership contracts.
@ApplicationModule(allowedDependencies = { "foundation", "audit :: record", "audit :: model" })
@NullMarked
package io.taskmigo.organization;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.ApplicationModule;
