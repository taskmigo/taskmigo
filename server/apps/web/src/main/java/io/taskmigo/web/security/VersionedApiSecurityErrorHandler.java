package io.taskmigo.web.security;

import io.taskmigo.web.request.RequestIds;
import io.taskmigo.web.request.RequestRecording;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.firewall.RequestRejectedException;
import org.springframework.security.web.firewall.RequestRejectedHandler;
import org.springframework.stereotype.Component;

/// Routes authentication failures, authorization failures and refused requests to the response renderer for the
/// matching API version.
///
/// Renderers are tried in their configured order and the first match owns the response. If no renderer supports the
/// request, the handler falls back to the servlet container's default error response so shared security code remains
/// independent of version-specific API envelopes.
@Component
final class VersionedApiSecurityErrorHandler
    implements AuthenticationEntryPoint, AccessDeniedHandler, RequestRejectedHandler
{

    private static final Logger LOGGER = LoggerFactory.getLogger(VersionedApiSecurityErrorHandler.class);

    private final List<ApiSecurityErrorRenderer> renderers;

    VersionedApiSecurityErrorHandler(List<ApiSecurityErrorRenderer> renderers) {
        this.renderers = renderers;
    }

    @Override
    public void commence(
        HttpServletRequest request,
        HttpServletResponse response,
        AuthenticationException authException
    ) throws IOException {
        this.write(request, response, HttpStatus.UNAUTHORIZED, "security.unauthorized", "Authentication is required");
    }

    @Override
    public void handle(
        HttpServletRequest request,
        HttpServletResponse response,
        AccessDeniedException accessDeniedException
    ) throws IOException {
        RequestRecording.refused(request);
        this.write(request, response, HttpStatus.FORBIDDEN, "security.forbidden", "Access is forbidden");
    }

    @Override
    public void handle(
        HttpServletRequest request,
        HttpServletResponse response,
        RequestRejectedException requestRejectedException
    ) throws IOException {
        // The reason can repeat what the caller sent, so only the identifier is logged.
        LOGGER.info("Request {} was refused before Access Control", RequestIds.of(request));
        this.write(
            request,
            response,
            HttpStatus.BAD_REQUEST,
            "security.bad-request",
            "The request is not written in an accepted form"
        );
    }

    private void write(
        HttpServletRequest request,
        HttpServletResponse response,
        HttpStatus status,
        String messageCode,
        String messageText
    ) throws IOException {
        for (ApiSecurityErrorRenderer renderer : this.renderers) {
            if (renderer.supports(request)) {
                renderer.write(response, status, messageCode, messageText);
                return;
            }
        }
        response.sendError(status.value(), messageText);
    }
}
