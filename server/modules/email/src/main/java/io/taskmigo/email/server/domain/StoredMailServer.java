package io.taskmigo.email.server.domain;

import io.taskmigo.email.secret.EncryptedSecret;
import org.jspecify.annotations.Nullable;

/// The Instance mail server as it is stored. A removed configuration keeps only its version.
///
/// @param version increases with every save and removal, and is never used again
public record StoredMailServer(long version, @Nullable MailServer server, @Nullable EncryptedSecret password) {}
