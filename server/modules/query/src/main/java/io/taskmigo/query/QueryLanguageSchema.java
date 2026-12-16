package io.taskmigo.query;

import java.util.List;

/// Editor and sort capabilities for one authorized list operation.
public record QueryLanguageSchema(String revision, List<Field> fields) {
    /// Effective capabilities of one field, including its full expression reference.
    public record Field(
        String path,
        String reference,
        String valueType,
        boolean nullable,
        boolean sortable,
        List<String> operators
    ) {}
}
