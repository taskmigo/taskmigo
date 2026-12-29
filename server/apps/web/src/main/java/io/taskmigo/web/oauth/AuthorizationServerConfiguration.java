package io.taskmigo.web.oauth;

import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.application.api.UserLanguageService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.security.CredentialRevisionClaim;
import io.taskmigo.web.security.session.UserSessionPrincipal;
import java.security.Principal;
import java.time.Duration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.security.oauth2.server.authorization.autoconfigure.servlet.OAuth2AuthorizationServerProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.integration.redis.util.RedisLockRegistry;
import org.springframework.security.config.annotation.web.configuration.OAuth2AuthorizationServerConfiguration;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.oidc.endpoint.OidcParameterNames;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.security.oauth2.server.authorization.token.JwtEncodingContext;
import org.springframework.security.oauth2.server.authorization.token.OAuth2TokenCustomizer;

/// Configures the OAuth authorization-server primitives and the claims used to identify Taskmigo principals.
///
/// Persisted interactive accounts share one user model. Authorization decisions are delegated to the API ACL layer.
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties({ IdentityProperties.class, OAuth2AuthorizationServerProperties.class })
class AuthorizationServerConfiguration {

    @Bean
    UserDetailsService interactiveUsers(UserService userService) {
        return username -> {
            var user = userService
                .findForAuthentication(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
            String passwordHash = user.passwordHash();
            if (passwordHash == null) {
                throw new UsernameNotFoundException("User has no interactive credential");
            }

            return new UserSessionPrincipal(
                user.id(),
                User.withUsername(user.username())
                    .password(passwordHash)
                    .roles(SystemUser.USERNAME.equals(user.username()) ? "SYSTEM" : "USER")
                    .disabled(!user.active())
                    .credentialsExpired(user.passwordChangeRequired())
                    .build(),
                user.credentialRevision()
            );
        };
    }

    @Bean
    RSAKey signingKey(IdentityProperties properties) {
        return SigningKeyStore.load(
            properties.signingKeyFile(),
            properties.signingKeyId(),
            properties.signingKeyAutoCreate()
        );
    }

    /// Locks one refresh grant at a time across Web instances. The lease exceeds the longest expected rotation.
    @Bean
    RedisLockRegistry refreshGrantLocks(RedisConnectionFactory redis, IdentityProperties properties) {
        return new RedisLockRegistry(redis, properties.refreshLockKey(), Duration.ofSeconds(15));
    }

    @Bean
    JWKSource<SecurityContext> jwkSource(RSAKey signingKey) {
        return new ImmutableJWKSet<>(new JWKSet(signingKey));
    }

    @Bean
    JwtDecoder jwtDecoder(JWKSource<SecurityContext> jwkSource) {
        return OAuth2AuthorizationServerConfiguration.jwtDecoder(jwkSource);
    }

    @Bean
    OAuth2TokenCustomizer<JwtEncodingContext> principalClaims(UserService userService, UserLanguageService languages) {
        return context -> {
            if (new OAuth2TokenType(OidcParameterNames.ID_TOKEN).equals(context.getTokenType())) {
                idTokenClaims(context, userService, languages);
                return;
            }
            if (!OAuth2TokenType.ACCESS_TOKEN.equals(context.getTokenType())) {
                return;
            }

            if (AuthorizationGrantType.CLIENT_CREDENTIALS.equals(context.getAuthorizationGrantType())) {
                context.getClaims().subject(context.getRegisteredClient().getClientId());
                context.getClaims().claim("principal_type", "service");
                userService
                    .findForAuthentication(SystemUser.USERNAME)
                    .filter(user -> user.active())
                    .ifPresent(user -> {
                        context.getClaims().claim("user_id", user.id().toString());
                        context.getClaims().claim("principal_username", user.username());
                    });
                return;
            }

            var authorization = context.getAuthorization();
            if (authorization == null) {
                return;
            }
            Object attribute = authorization.getAttribute(Principal.class.getName());
            UserSessionPrincipal principal =
                attribute instanceof Authentication authentication
                    ? UserSessionPrincipal.fromAuthentication(authentication)
                    : null;
            if (principal == null || !authorization.getPrincipalName().equals(principal.getUsername())) {
                return;
            }
            userService
                .findForAuthentication(principal.userId())
                .filter(user -> user.permitsNormalAuthentication(principal.credentialRevision()))
                .ifPresent(user -> {
                    context.getClaims().claim("principal_type", "user");
                    context.getClaims().claim("user_id", user.id().toString());
                    context.getClaims().claim("principal_username", user.username());
                    context
                        .getClaims()
                        .claim(CredentialRevisionClaim.NAME, Long.toString(principal.credentialRevision()));
                });
        };
    }

    /// Identifies the signed-in User to the client, whose ID token subject is only the sign-in username, and reports the
    /// language they chose on their account as the standard OIDC `locale` claim. A User who follows the sign-in
    /// provider gets no `locale` claim, so the web application falls back to the browser's language.
    private static void idTokenClaims(
        JwtEncodingContext context,
        UserService userService,
        UserLanguageService languages
    ) {
        var authorization = context.getAuthorization();
        if (authorization == null) {
            return;
        }
        userService
            .findForAuthentication(authorization.getPrincipalName())
            .filter(user -> user.active())
            .ifPresent(user -> {
                context.getClaims().claim("user_id", user.id().toString());
                var language = languages.find(user.id());
                if (!UserLanguageService.PROVIDER.equals(language)) {
                    context.getClaims().claim("locale", language);
                }
            });
    }
}
