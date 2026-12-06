package io.taskmigo.migration.reconciliation.oauth;

import java.time.Duration;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/// Defines one managed OAuth client using framework-neutral configuration values.
public record OAuthClientDefinition(
    String clientId,
    String rawSecret,
    String clientName,
    Set<String> clientAuthenticationMethods,
    Set<String> authorizationGrantTypes,
    Set<String> redirectUris,
    Set<String> postLogoutRedirectUris,
    Set<String> scopes,
    boolean requireProofKey,
    boolean requireAuthorizationConsent,
    @Nullable String jwkSetUri,
    @Nullable String tokenEndpointAuthenticationSigningAlgorithm,
    Duration authorizationCodeTimeToLive,
    Duration accessTokenTimeToLive,
    String accessTokenFormat,
    Duration deviceCodeTimeToLive,
    boolean reuseRefreshTokens,
    Duration refreshTokenTimeToLive,
    String idTokenSignatureAlgorithm
) {
    public OAuthClientDefinition {
        clientAuthenticationMethods = Set.copyOf(clientAuthenticationMethods);
        authorizationGrantTypes = Set.copyOf(authorizationGrantTypes);
        redirectUris = Set.copyOf(redirectUris);
        postLogoutRedirectUris = Set.copyOf(postLogoutRedirectUris);
        scopes = Set.copyOf(scopes);
    }
}
