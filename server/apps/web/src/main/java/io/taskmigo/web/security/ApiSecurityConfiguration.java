package io.taskmigo.web.security;

import io.taskmigo.web.oauth.TokenEndpointCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.CredentialsExpiredException;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.oauth2.server.authorization.settings.AuthorizationServerSettings;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.DefaultRedirectStrategy;
import org.springframework.security.web.RedirectStrategy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.LoginUrlAuthenticationEntryPoint;
import org.springframework.security.web.util.matcher.RequestMatcher;

@Configuration(proxyBeanMethods = false)
@EnableWebSecurity
class ApiSecurityConfiguration {

    private static final String VERSIONED_API_PATTERN = "/api/v*/**";

    @Bean
    SecurityFilterChain securityFilterChain(
        HttpSecurity http,
        VersionedApiSecurityErrorHandler securityErrors,
        AuthorizationServerSettings authorizationServerSettings,
        RequestAuthorizationManager requestAuthorizationManager,
        TokenEndpointCustomizer tokenEndpoint,
        TemporaryPasswordChallenge challenge
    ) {
        RequestMatcher authEndpointMatcher = request ->
            authorizationServerSettings.getAuthorizationEndpoint().equals(request.getServletPath());

        RedirectStrategy redirects = new DefaultRedirectStrategy();

        http.authorizeHttpRequests(authorize ->
            authorize
                .requestMatchers(authEndpointMatcher)
                .authenticated()
                .requestMatchers(VERSIONED_API_PATTERN)
                .access(requestAuthorizationManager)
                .anyRequest()
                .permitAll()
        )
            .csrf(csrf -> csrf.ignoringRequestMatchers(VERSIONED_API_PATTERN))
            .exceptionHandling(exceptions ->
                exceptions.defaultAuthenticationEntryPointFor(
                    new LoginUrlAuthenticationEntryPoint("/login"),
                    authEndpointMatcher
                )
            )
            .formLogin(form ->
                form
                    .loginPage("/login")
                    .failureHandler((request, response, failure) -> {
                        boolean mustChange = failure instanceof CredentialsExpiredException && challenge.begin(request);
                        // The failure holds the submitted credential, so it must not be kept in the session.
                        redirects.sendRedirect(request, response, mustChange ? "/change-password" : "/login?error");
                    })
                    .permitAll()
            )
            .oauth2AuthorizationServer(authorizationServer ->
                authorizationServer.oidc(Customizer.withDefaults()).tokenEndpoint(tokenEndpoint)
            )
            .oauth2ResourceServer(resourceServer ->
                resourceServer
                    .authenticationEntryPoint(securityErrors)
                    .accessDeniedHandler(securityErrors)
                    .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))
            );
        return http.build();
    }

    private static JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(new JwtGrantedAuthoritiesConverter());
        return converter;
    }
}
