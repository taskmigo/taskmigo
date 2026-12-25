package io.taskmigo.web.oauth;

import io.taskmigo.identity.user.application.api.UserSessionLifecycleService;
import io.taskmigo.web.security.session.UserSessionPrincipal;
import java.security.Principal;
import org.jspecify.annotations.Nullable;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.server.authorization.OAuth2Authorization;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.transaction.annotation.Transactional;

/// Prevents interactive grants from recreating OAuth state after their persisted User is deleted, and refresh grants
/// from replacing a token that another request already consumed.
///
/// Every interactive write holds the User row lock until commit. The comparison with the persisted refresh token and
/// the write that follows are therefore one atomic step, even when the distributed lock has been lost.
///
/// #677: the delegate looks up the client while it still reads the authorization. Only a transaction makes both
/// queries share one connection; otherwise concurrent reads can take the whole pool and wait for each other.
@Transactional
class GuardedOAuth2AuthorizationService implements OAuth2AuthorizationService {

    private final OAuth2AuthorizationService delegate;
    private final UserSessionLifecycleService lifecycle;

    GuardedOAuth2AuthorizationService(OAuth2AuthorizationService delegate, UserSessionLifecycleService lifecycle) {
        this.delegate = delegate;
        this.lifecycle = lifecycle;
    }

    @Override
    public void save(OAuth2Authorization authorization) {
        if (AuthorizationGrantType.CLIENT_CREDENTIALS.equals(authorization.getAuthorizationGrantType())) {
            this.delegate.save(authorization);
            return;
        }
        Object attribute = authorization.getAttribute(Principal.class.getName());
        UserSessionPrincipal principal =
            attribute instanceof Authentication authentication
                ? UserSessionPrincipal.fromAuthentication(authentication)
                : null;
        if (
            principal == null ||
            !authorization.getPrincipalName().equals(principal.getUsername()) ||
            !this.lifecycle.runIfCredentialCurrent(principal.userId(), principal.credentialRevision(), () ->
                this.replace(authorization)
            )
        ) {
            throw new OAuth2AuthenticationException(OAuth2ErrorCodes.INVALID_GRANT);
        }
    }

    private void replace(OAuth2Authorization authorization) {
        if (!RefreshTokenRotation.mayReplace(this.delegate.findById(authorization.getId()))) {
            throw new RefreshTokenRotation.SupersededException();
        }
        this.delegate.save(authorization);
    }

    @Override
    public void remove(OAuth2Authorization authorization) {
        this.delegate.remove(authorization);
    }

    @Transactional(readOnly = true)
    @Override
    public @Nullable OAuth2Authorization findById(String id) {
        return this.delegate.findById(id);
    }

    @Transactional(readOnly = true)
    @Override
    public @Nullable OAuth2Authorization findByToken(String token, @Nullable OAuth2TokenType tokenType) {
        return this.delegate.findByToken(token, tokenType);
    }
}
