package io.taskmigo.authorization.log.persistence;

import io.taskmigo.authorization.log.application.RequestBodyReader;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/// Reads JSON request bodies. The API accepts no other format.
@Component
public final class JsonRequestBodyReader implements RequestBodyReader {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Override
    public Object read(byte[] body) {
        try {
            return JSON.readValue(body, Object.class);
        } catch (JacksonException exception) {
            throw new IllegalArgumentException("The request body is not valid JSON", exception);
        }
    }
}
