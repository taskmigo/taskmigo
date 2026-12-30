package io.taskmigo.web.request;

import io.taskmigo.authorization.log.RecordedObject;
import io.taskmigo.authorization.log.application.api.AclLogRecorder;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.util.ContentCachingRequestWrapper;
import org.springframework.web.util.WebUtils;

/// Collects what the ACL log needs while a request runs. It does nothing when recording is off.
@Component
public final class RequestRecording {

    private static final Logger LOGGER = LoggerFactory.getLogger(RequestRecording.class);
    private static final String OBJECT = RequestRecording.class.getName() + ".object";
    private static final String TARGET = RequestRecording.class.getName() + ".target";
    private static final String ACTOR_NAME = RequestRecording.class.getName() + ".actorName";
    private static final List<String> READING_METHODS = List.of("GET", "HEAD");

    private final @Nullable AclLogRecorder recorder;

    RequestRecording(ObjectProvider<AclLogRecorder> recorder) {
        this.recorder = recorder.getIfAvailable();
    }

    /// Remembers how the actor was called during the request.
    public static void actorName(HttpServletRequest request, String name) {
        request.setAttribute(ACTOR_NAME, name);
    }

    static String actorName(HttpServletRequest request) {
        return request.getAttribute(ACTOR_NAME) instanceof String name ? name : "";
    }

    /// Names the object of an operation whose path holds more than one identifier. Call it before [#object].
    public static void target(HttpServletRequest request, UUID target) {
        request.setAttribute(TARGET, target);
    }

    /// Remembers the objects of the operation. Call it before the operation changes anything.
    public void object(HttpServletRequest request, QuerySchemaView schema, QueryFieldContext context) {
        if (this.recorder != null) {
            boolean changes = !READING_METHODS.contains(request.getMethod());
            request.setAttribute(OBJECT, this.recorder.object(schema, context, named(request), changes));
        }
    }

    static @Nullable RecordedObject object(HttpServletRequest request) {
        return request.getAttribute(OBJECT) instanceof RecordedObject object ? object : null;
    }

    /// Reads the body of a refused request, which never reached the code that reads it. Call it before the response is
    /// written, because the body cannot be read afterwards. It does nothing when recording is off.
    public static void refused(HttpServletRequest request) {
        ContentCachingRequestWrapper cached = WebUtils.getNativeRequest(request, ContentCachingRequestWrapper.class);
        // A client that waits for permission has not sent the body and never will.
        if (cached == null || cached.getContentLengthLong() <= 0 || cached.getHeader(HttpHeaders.EXPECT) != null) {
            return;
        }
        try {
            cached.getInputStream().readNBytes(AclLogFilter.BODY_LIMIT + 1);
        } catch (IOException exception) {
            LOGGER.debug("The body of a refused request cannot be read", exception);
        }
    }

    /// An operation on one object names it with the only identifier in its path, unless it said which one it is. The
    /// path also has the API version.
    private static @Nullable UUID named(HttpServletRequest request) {
        if (request.getAttribute(TARGET) instanceof UUID target) {
            return target;
        }
        if (!(request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE) instanceof Map<?, ?> variables)) {
            return null;
        }
        List<UUID> identifiers = variables
            .values()
            .stream()
            .flatMap(value -> identifier(String.valueOf(value)).stream())
            .toList();
        return identifiers.size() == 1 ? identifiers.getFirst() : null;
    }

    private static Optional<UUID> identifier(String value) {
        try {
            return Optional.of(UUID.fromString(value));
        } catch (IllegalArgumentException _) {
            return Optional.empty();
        }
    }
}
