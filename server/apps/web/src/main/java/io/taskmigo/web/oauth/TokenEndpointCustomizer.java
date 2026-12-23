package io.taskmigo.web.oauth;

import io.micrometer.observation.ObservationRegistry;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServletServerHttpResponse;
import org.springframework.integration.redis.util.RedisLockRegistry;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.configurers.oauth2.server.authorization.OAuth2TokenEndpointConfigurer;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.http.converter.OAuth2ErrorHttpMessageConverter;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2RefreshTokenAuthenticationProvider;
import org.springframework.security.oauth2.server.authorization.web.authentication.OAuth2ErrorAuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.stereotype.Component;

/// Coordinates refresh grants and reports a coordination failure separately from a rejected grant.
@Component
public final class TokenEndpointCustomizer implements Customizer<OAuth2TokenEndpointConfigurer> {

    private final OAuth2AuthorizationService authorizations;
    private final RedisLockRegistry locks;
    private final LettuceConnectionFactory redis;
    private final ObservationRegistry observations;
    private final AuthenticationFailureHandler rejected = new OAuth2ErrorAuthenticationFailureHandler();
    private final OAuth2ErrorHttpMessageConverter errors = new OAuth2ErrorHttpMessageConverter();

    TokenEndpointCustomizer(
        OAuth2AuthorizationService authorizations,
        RedisLockRegistry locks,
        LettuceConnectionFactory redis,
        ObservationRegistry observations
    ) {
        this.authorizations = authorizations;
        this.locks = locks;
        this.redis = redis;
        this.observations = observations;
    }

    @Override
    public void customize(OAuth2TokenEndpointConfigurer tokenEndpoint) {
        tokenEndpoint
            .authenticationProviders(providers ->
                providers.replaceAll(provider ->
                    provider instanceof OAuth2RefreshTokenAuthenticationProvider
                        ? new SerializedRefreshTokenAuthenticationProvider(
                              provider,
                              this.authorizations,
                              this.locks,
                              this.redis,
                              this.observations
                          )
                        : provider
                )
            )
            .errorResponseHandler(this::writeError);
    }

    /// OAuth defines no token-endpoint error for a temporary failure, and HTTP 400 would read as a rejected grant.
    private void writeError(HttpServletRequest request, HttpServletResponse response, AuthenticationException exception)
        throws IOException, ServletException
    {
        if (
            exception instanceof OAuth2AuthenticationException failure &&
            OAuth2ErrorCodes.TEMPORARILY_UNAVAILABLE.equals(failure.getError().getErrorCode())
        ) {
            response.setHeader(HttpHeaders.RETRY_AFTER, "1");
            var output = new ServletServerHttpResponse(response);
            output.setStatusCode(HttpStatus.SERVICE_UNAVAILABLE);
            this.errors.write(failure.getError(), null, output);
            return;
        }
        this.rejected.onAuthenticationFailure(request, response, exception);
    }
}
