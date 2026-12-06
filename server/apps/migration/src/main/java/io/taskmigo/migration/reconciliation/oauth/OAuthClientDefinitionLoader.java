package io.taskmigo.migration.reconciliation.oauth;

import io.taskmigo.migration.resource.MigrationYamlReader;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.boot.context.properties.bind.BindHandler;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.bind.PropertySourcesPlaceholdersResolver;
import org.springframework.boot.context.properties.bind.handler.NoUnboundElementsBindHandler;
import org.springframework.boot.context.properties.source.ConfigurationPropertySources;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.boot.security.oauth2.server.authorization.autoconfigure.servlet.OAuth2AuthorizationServerProperties.Client;
import org.springframework.core.env.Environment;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

/// Loads native Authorization Server client definitions and resolves their configuration.
@Component
public final class OAuthClientDefinitionLoader {

    private final MigrationYamlReader yaml;
    private final Environment environment;
    private final YamlPropertySourceLoader propertySourceLoader = new YamlPropertySourceLoader();

    public OAuthClientDefinitionLoader(MigrationYamlReader yaml, Environment environment) {
        this.yaml = yaml;
        this.environment = environment;
    }

    public Map<String, OAuthClientDefinition> load() {
        if (!this.environment.getProperty("TM_BROWSER_AUTHENTICATION_ENABLED", Boolean.class, true)) {
            return Map.of();
        }
        byte[] source = this.yaml.read("reconciliation/oauth/clients.yaml");
        Map<String, Object> root = this.yaml.readMap(source);
        if (!root.keySet().equals(Set.of("clients"))) {
            throw new IllegalStateException("clients.yaml must contain only the clients root property");
        }

        Resource resource = new ByteArrayResource(source, "clients.yaml");
        List<PropertySource<?>> sources;
        try {
            sources = this.propertySourceLoader.load("migration-oauth", resource);
        } catch (IOException exception) {
            throw new IllegalStateException("Unable to bind OAuth client definitions", exception);
        }
        Binder binder = new Binder(
            ConfigurationPropertySources.from(sources),
            new PropertySourcesPlaceholdersResolver(this.environment)
        );
        Map<String, Client> clients = binder
            .bind(
                "clients",
                Bindable.mapOf(String.class, Client.class),
                new NoUnboundElementsBindHandler(BindHandler.DEFAULT)
            )
            .orElseGet(Map::of);
        return oauthClients(clients);
    }

    public static Map<String, OAuthClientDefinition> oauthClients(Map<String, Client> clients) {
        Map<String, OAuthClientDefinition> result = new LinkedHashMap<>();
        clients.forEach((registrationId, client) -> result.put(registrationId, oauthClient(client)));
        return Map.copyOf(result);
    }

    private static OAuthClientDefinition oauthClient(Client client) {
        var registration = client.getRegistration();
        var token = client.getToken();
        String clientId = Objects.requireNonNull(registration.getClientId(), "Client id is required");
        if (registration.getClientAuthenticationMethods().isEmpty()) {
            throw new IllegalStateException("Client authentication methods are required: " + clientId);
        }
        if (registration.getAuthorizationGrantTypes().isEmpty()) {
            throw new IllegalStateException("Authorization grant types are required: " + clientId);
        }
        return new OAuthClientDefinition(
            clientId,
            Objects.requireNonNull(registration.getClientSecret(), "Client secret is required"),
            registration.getClientName() == null ? clientId : registration.getClientName(),
            registration.getClientAuthenticationMethods(),
            registration.getAuthorizationGrantTypes(),
            registration.getRedirectUris(),
            registration.getPostLogoutRedirectUris(),
            registration.getScopes(),
            client.isRequireProofKey(),
            client.isRequireAuthorizationConsent(),
            client.getJwkSetUri(),
            client.getTokenEndpointAuthenticationSigningAlgorithm(),
            Objects.requireNonNull(token.getAuthorizationCodeTimeToLive()),
            Objects.requireNonNull(token.getAccessTokenTimeToLive()),
            Objects.requireNonNull(token.getAccessTokenFormat()),
            Objects.requireNonNull(token.getDeviceCodeTimeToLive()),
            token.isReuseRefreshTokens(),
            Objects.requireNonNull(token.getRefreshTokenTimeToLive()),
            Objects.requireNonNull(token.getIdTokenSignatureAlgorithm(), "ID token signature algorithm is required")
        );
    }
}
