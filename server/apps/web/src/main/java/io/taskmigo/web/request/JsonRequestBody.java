package io.taskmigo.web.request;

import io.taskmigo.authorization.request.RequestBodyReader;
import io.taskmigo.authorization.request.UnreadableBodyException;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.springframework.http.MediaType;
import org.springframework.web.util.WebUtils;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Reads the JSON body of an HTTP request for conditions, before a controller reads the same body.
///
/// It must never see another value than the controller, so it refuses everything that could be read in two ways.
public final class JsonRequestBody implements RequestBodyReader {

    private static final JsonMapper JSON = JsonMapper.builder()
        .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
        .build();

    private final HttpServletRequest request;
    private final Set<String> accepted;
    private @Nullable JsonNode content;

    /// @param accepted the lists that the operation accepts; no other can be read
    public JsonRequestBody(HttpServletRequest request, Set<String> accepted) {
        this.request = request;
        this.accepted = accepted;
    }

    @Override
    public @Nullable List<String> list(String field) {
        // #697: A misspelled list must not look like one that was left out, or a Deny would let the request pass.
        if (!this.accepted.contains(field)) {
            throw unreadable();
        }
        if (this.content == null) {
            this.content = this.read();
        }
        JsonNode value = this.content.get(field);
        if (value == null || value.isNull()) {
            return null;
        }
        if (!value.isArray()) {
            throw unreadable();
        }
        List<String> texts = new ArrayList<>();
        for (JsonNode element : value) {
            if (!element.isString()) {
                throw unreadable();
            }
            texts.add(element.stringValue());
        }
        return texts;
    }

    private JsonNode read() {
        RepeatableBodyRequest repeatable = WebUtils.getNativeRequest(this.request, RepeatableBodyRequest.class);
        if (repeatable == null) {
            throw unreadable();
        }
        try {
            String type = this.request.getContentType();
            Charset charset = type == null ? null : MediaType.parseMediaType(type).getCharset();
            // The controller decodes other character sets itself, while JSON finds out which Unicode form it has.
            if (charset != null && !charset.name().startsWith("UTF-")) {
                throw unreadable();
            }
            return JSON.readTree(repeatable.body());
        } catch (IOException | JacksonException | IllegalArgumentException _) {
            throw unreadable();
        }
    }

    private static UnreadableBodyException unreadable() {
        return new UnreadableBodyException();
    }
}
