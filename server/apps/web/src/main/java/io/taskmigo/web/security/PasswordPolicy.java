package io.taskmigo.web.security;

import io.taskmigo.identity.user.UserException;
import java.nio.charset.StandardCharsets;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

/// Applies the same policy to administrator-set and user-selected passwords.
/// The existing delegating encoder uses BCrypt, which has a 72-byte input limit.
@Component
public final class PasswordPolicy {

    public void validate(@Nullable String password) {
        if (
            password == null ||
            password.isBlank() ||
            password.codePointCount(0, password.length()) < 15 ||
            password.getBytes(StandardCharsets.UTF_8).length > 72
        ) {
            throw new UserException(
                UserException.Type.INVALID_INPUT,
                "Password must contain at least 15 characters and at most 72 UTF-8 bytes"
            );
        }
    }
}
