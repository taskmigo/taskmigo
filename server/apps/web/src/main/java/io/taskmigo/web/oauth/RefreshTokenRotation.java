package io.taskmigo.web.oauth;

import java.io.Serial;
import org.jspecify.annotations.Nullable;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.server.authorization.OAuth2Authorization;

/// Carries the refresh token a request presented to the write that replaces it.
///
/// Spring's refresh grant saves the successor without naming its predecessor. The guarded save needs the predecessor
/// to refuse a rotation that started from a token another request already consumed.
final class RefreshTokenRotation {

    private static final ScopedValue<String> PRESENTED = ScopedValue.newInstance();

    private RefreshTokenRotation() {}

    static <T extends @Nullable Object> T from(
        String presentedToken,
        ScopedValue.CallableOp<T, RuntimeException> grant
    ) {
        return ScopedValue.where(PRESENTED, presentedToken).call(grant);
    }

    /// Returns whether a write may replace the persisted grant. Writes outside a refresh grant are not restricted.
    static boolean mayReplace(@Nullable OAuth2Authorization persisted) {
        if (!PRESENTED.isBound()) {
            return true;
        }
        var token = persisted == null ? null : persisted.getRefreshToken();
        return token != null && token.isActive() && token.getToken().getTokenValue().equals(PRESENTED.get());
    }

    /// Rejects a rotation whose token was valid when the grant started but consumed or revoked before it was saved.
    static final class SupersededException extends OAuth2AuthenticationException {

        @Serial
        private static final long serialVersionUID = 1L;

        SupersededException() {
            super(OAuth2ErrorCodes.INVALID_GRANT);
        }
    }
}
