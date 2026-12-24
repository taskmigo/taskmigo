/// Masks sensitive data before it is stored or sent, with the rules the client and the OpenTelemetry Collector also use.
@NamedInterface("redaction")
@NullMarked
package io.taskmigo.foundation.redaction;

import org.jspecify.annotations.NullMarked;
import org.springframework.modulith.NamedInterface;
