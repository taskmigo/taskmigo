package io.taskmigo.web.oauth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserLanguageService;
import io.taskmigo.identity.user.application.api.UserService;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.oidc.endpoint.OidcParameterNames;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.server.authorization.OAuth2Authorization;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.security.oauth2.server.authorization.token.JwtEncodingContext;
import org.springframework.security.oauth2.server.authorization.token.OAuth2TokenCustomizer;

@Tag("feature/access")
@Tag("feature/authentication")
@Tag("feature/organizations")
class AuthorizationServerLocaleClaimUnitTest {

    private final UserService users = mock(UserService.class);
    private final UserLanguageService languages = mock(UserLanguageService.class);
    private final OAuth2TokenCustomizer<JwtEncodingContext> customizer =
        new AuthorizationServerConfiguration().principalClaims(this.users, this.languages);

    /// Verifies that a User's chosen language reaches the ID token.
    /// Given: an active User whose account language is Japanese.
    /// Expect: the ID token carries `locale` = `ja`.
    @Test
    @Tag("requirement:GENERAL-AC-0003")
    @DisplayName("reports the chosen account language as the locale claim")
    void shouldAddLocaleClaimWhenUserChoseLanguage() {
        // Arrange
        UUID id = UUID.randomUUID();
        JwtClaimsSet.Builder claims = idTokenClaims("alice");
        when(this.users.findForAuthentication("alice")).thenReturn(Optional.of(active(id)));
        when(this.languages.find(id)).thenReturn("ja");
        JwtEncodingContext context = context(claims, "alice");
        // Act
        this.customizer.customize(context);
        // Assert
        assertThat(claims.build().getClaimAsString("locale")).isEqualTo("ja");
    }

    /// Verifies that following the provider leaves the claim out.
    /// Given: an active User who follows the sign-in provider.
    /// Expect: the ID token has no `locale` claim.
    @Test
    @Tag("requirement:GENERAL-AC-0002")
    @DisplayName("omits the locale claim when the user follows the provider")
    void shouldOmitLocaleClaimWhenUserFollowsProvider() {
        // Arrange
        UUID id = UUID.randomUUID();
        JwtClaimsSet.Builder claims = idTokenClaims("alice");
        when(this.users.findForAuthentication("alice")).thenReturn(Optional.of(active(id)));
        when(this.languages.find(id)).thenReturn(UserLanguageService.PROVIDER);
        // Act
        this.customizer.customize(context(claims, "alice"));
        // Assert
        assertThat(claims.build().hasClaim("locale")).isFalse();
    }

    /// Verifies that the client learns which User signed in.
    /// Given: an active User, whose ID token subject is the sign-in username.
    /// Expect: the ID token carries the User's identity as `user_id`.
    @Test
    @Tag("requirement:WORKSPACE-UI-0011")
    @Tag("testcase:WORKSPACE-TC-0183:fEXFYOI3")
    @DisplayName("identifies the signed-in User in the ID token")
    void shouldAddUserIdClaimForSignedInUser() {
        // Arrange
        UUID id = UUID.randomUUID();
        JwtClaimsSet.Builder claims = idTokenClaims("alice");
        when(this.users.findForAuthentication("alice")).thenReturn(Optional.of(active(id)));
        when(this.languages.find(id)).thenReturn(UserLanguageService.PROVIDER);
        // Act
        this.customizer.customize(context(claims, "alice"));
        // Assert
        assertThat(claims.build().getClaimAsString("user_id")).isEqualTo(id.toString());
    }

    private static AuthenticationInfo active(UUID id) {
        return new AuthenticationInfo(id, "alice", "Alice", true, null);
    }

    private static JwtClaimsSet.Builder idTokenClaims(String subject) {
        return JwtClaimsSet.builder().subject(subject).issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(60));
    }

    private static JwtEncodingContext context(JwtClaimsSet.Builder claims, String principalName) {
        JwtEncodingContext context = mock(JwtEncodingContext.class);
        OAuth2Authorization authorization = mock(OAuth2Authorization.class);
        when(authorization.getPrincipalName()).thenReturn(principalName);
        when(context.getTokenType()).thenReturn(new OAuth2TokenType(OidcParameterNames.ID_TOKEN));
        when(context.getAuthorization()).thenReturn(authorization);
        when(context.getClaims()).thenReturn(claims);
        return context;
    }
}
