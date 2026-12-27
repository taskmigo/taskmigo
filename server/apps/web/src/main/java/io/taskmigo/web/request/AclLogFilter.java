package io.taskmigo.web.request;

import io.taskmigo.authorization.log.RecordedRequest;
import io.taskmigo.authorization.log.RecordedRequest.Exchange;
import io.taskmigo.authorization.log.RecordedRequest.Header;
import io.taskmigo.authorization.log.application.api.AclLogRecorder;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingRequestWrapper;

/// Hands every request that Access Control decided about to the ACL log, together with its HTTP side.
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
final class AclLogFilter extends OncePerRequestFilter {

    /// The web host answers the browser and calls this API with its own address and without cookies, so it sends what
    /// the browser used. Both are only shown to investigators and never trusted.
    static final String ORIGINAL_URL = "X-Taskmigo-Original-Url";
    static final String COOKIES = "X-Taskmigo-Cookies";
    static final int BODY_LIMIT = 16 * 1024;

    private static final Logger LOGGER = LoggerFactory.getLogger(AclLogFilter.class);
    private static final Set<String> SHOWN_SEPARATELY = Set.of(
        ORIGINAL_URL.toLowerCase(Locale.ROOT),
        COOKIES.toLowerCase(Locale.ROOT),
        HttpHeaders.COOKIE.toLowerCase(Locale.ROOT)
    );

    private final @Nullable AclLogRecorder recorder;

    AclLogFilter(ObjectProvider<AclLogRecorder> recorder) {
        this.recorder = recorder.getIfAvailable();
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return this.recorder == null || !request.getRequestURI().startsWith("/api/v");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
        throws ServletException, IOException
    {
        Instant startedAt = Instant.now();
        // One byte more than the limit tells a body that is too long from one that just fits.
        ContentCachingRequestWrapper cached = new ContentCachingRequestWrapper(request, BODY_LIMIT + 1);
        boolean completed = false;
        try {
            chain.doFilter(cached, response);
            completed = true;
        } finally {
            this.record(cached, response, startedAt, completed);
        }
    }

    private void record(
        ContentCachingRequestWrapper request,
        HttpServletResponse response,
        Instant startedAt,
        boolean completed
    ) {
        AuthorizationContext context =
            request.getAttribute(AuthorizationContext.ATTRIBUTE) instanceof AuthorizationContext found ? found : null;
        AuthorizationEvidence evidence = context == null ? null : context.evidence();
        if (this.recorder == null || context == null || evidence == null) {
            return;
        }
        try {
            int status = completed ? response.getStatus() : HttpServletResponse.SC_INTERNAL_SERVER_ERROR;
            byte[] body = request.getContentAsByteArray();
            boolean truncated = body.length > BODY_LIMIT;
            String cookies = request.getHeader(COOKIES);
            this.recorder.record(
                new RecordedRequest(
                    RequestIds.of(request),
                    startedAt,
                    RequestRecording.actorName(request),
                    evidence,
                    RequestRecording.object(request),
                    context.delegationRuling(),
                    new Exchange(
                        url(request),
                        status,
                        requestHeaders(request),
                        cookies == null ? request.getHeader(HttpHeaders.COOKIE) : cookies,
                        truncated ? Arrays.copyOf(body, BODY_LIMIT) : body,
                        truncated,
                        responseHeaders(response)
                    )
                )
            );
        } catch (RuntimeException exception) {
            LOGGER.warn("The ACL log cannot record request {}", RequestIds.of(request), exception);
        }
    }

    private static String url(HttpServletRequest request) {
        String original = request.getHeader(ORIGINAL_URL);
        if (original != null) {
            return original;
        }
        String query = request.getQueryString();
        return request.getRequestURL() + (query == null ? "" : "?" + query);
    }

    private static List<Header> requestHeaders(HttpServletRequest request) {
        return Collections.list(request.getHeaderNames())
            .stream()
            .map(name -> name.toLowerCase(Locale.ROOT))
            .distinct()
            .filter(name -> !SHOWN_SEPARATELY.contains(name))
            .sorted()
            .flatMap(name ->
                Collections.list(request.getHeaders(name))
                    .stream()
                    .map(value -> new Header(name, value))
            )
            .toList();
    }

    private static List<Header> responseHeaders(HttpServletResponse response) {
        return response
            .getHeaderNames()
            .stream()
            .map(name -> name.toLowerCase(Locale.ROOT))
            .distinct()
            .sorted()
            .flatMap(name ->
                response
                    .getHeaders(name)
                    .stream()
                    .map(value -> new Header(name, value))
            )
            .toList();
    }
}
