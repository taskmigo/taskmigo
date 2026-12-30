package io.taskmigo.web.api.support.query;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;

import io.taskmigo.query.FilterByCompiler;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QueryOperator;
import io.taskmigo.query.QueryPath;
import io.taskmigo.query.QueryPredicate;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.query.QuerySort;
import io.taskmigo.query.TypeDescriptor;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@Tag("feature/search")
class ListQueryMultiSortContractUnitTest {

    @Mock
    private FilterByCompiler filters;

    @Mock
    private QuerySchemaView schema;

    @Mock
    private QueryPredicate<TestObject> predicate;

    /**
     * Verifies that repeated sortBy query values compile into ordered database-side sorting.
     *
     * Given: a request with sortBy values "name" and "-createdAt", both allow-listed as sortable.
     * Expect: the compiled query preserves priority and maps the prefix to ASC then DESC directions.
     */
    @Tag("testcase:SEARCH-TC-0007:61AGdVnA")
    @Test
    @DisplayName("compiles repeated sortBy values in priority order")
    void shouldCompileMultipleSortFieldsWhenRequestContainsRepeatedSortByValues() {
        // Arrange
        QueryFieldContext context = QueryFieldContext.empty();
        when(this.schema.operation()).thenReturn("test.objects.list");
        when(this.schema.field(QueryPath.of("name"), context)).thenReturn(
            Optional.of(sortableField("name", String.class))
        );
        when(this.schema.field(QueryPath.of("createdAt"), context)).thenReturn(
            Optional.of(sortableField("createdAt", Instant.class))
        );
        doReturn(this.predicate).when(this.filters).compileTyped(this.schema, context, null);
        ListQueryOptions request = new ListQueryOptions();
        request.setSortBy(List.of("name", "-createdAt"));
        ListQueryOptionsCompiler compiler = new ListQueryOptionsCompiler(List.of(this.schema), this.filters);

        // Act
        ListQuerySpec<TestObject> result = compiler.compile("test.objects.list", request, context);

        // Assert
        assertThat(result.sorting()).containsExactly(
            new QuerySort(QueryPath.of("name"), QuerySort.Direction.ASC),
            new QuerySort(QueryPath.of("createdAt"), QuerySort.Direction.DESC)
        );
    }

    private static QueryFieldDescriptor sortableField(String path, Class<?> type) {
        return new QueryFieldDescriptor(
            QueryPath.of(path),
            TypeDescriptor.of(type),
            false,
            Set.of(QueryOperator.EQ),
            true
        );
    }

    private static final class TestObject {}
}
