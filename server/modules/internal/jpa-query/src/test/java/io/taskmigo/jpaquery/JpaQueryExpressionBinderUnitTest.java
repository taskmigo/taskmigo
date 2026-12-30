package io.taskmigo.jpaquery;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/search")
class JpaQueryExpressionBinderUnitTest {

    @Tag("testcase:SEARCH-TC-0004:LqTJxYJb")
    @Test
    @DisplayName("escapes literal SQL LIKE metacharacters exactly once for contains")
    void shouldEscapeLiteralLikeMetacharactersWhenBuildingContainsPattern() {
        assertThat(JpaQueryExpressionBinder.literalContainsPattern("a%b_c\\d")).isEqualTo("%a\\%b\\_c\\\\d%");
    }

    @Test
    @DisplayName("accepts a boolean value for a primitive boolean attribute")
    void shouldAcceptBooleanWhenAttributeIsPrimitive() {
        assertThat(JpaQueryExpressionBinder.coerce(true, boolean.class)).isEqualTo(true);
    }
}
