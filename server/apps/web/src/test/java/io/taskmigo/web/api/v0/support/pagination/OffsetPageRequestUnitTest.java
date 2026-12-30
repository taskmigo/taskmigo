package io.taskmigo.web.api.v0.support.pagination;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("feature/search")
class OffsetPageRequestUnitTest {

    /**
     * Verifies that the highest page number is accepted at every page size.
     *
     * Given: the highest valid page number with the smallest, default and largest page sizes.
     * Expect: no validation violation, so every first row offset fits the integer range.
     */
    @ParameterizedTest
    @Tag("requirement:QUERY-PAGINATION-BR-0001")
    @CsvSource({ "21474837,1", "21474837,20", "21474837,100", "1,100" })
    @DisplayName("should accept the highest page number at every page size")
    void shouldAcceptHighestPageWhenPageSizeVaries(int page, int pageSize) {
        // Arrange
        var request = request(page, pageSize);

        // Act + Assert
        assertThat(violations(request)).isEmpty();
    }

    /**
     * Verifies that a page number above the highest supported page is rejected on the page field.
     *
     * Given: page numbers just above the highest supported page and the maximum integer, at several page sizes.
     * Expect: exactly one violation on the page property with the range message.
     */
    @ParameterizedTest
    @Tag("requirement:QUERY-PAGINATION-BR-0001")
    @CsvSource({ "21474838,1", "21474838,20", "21474838,100", "2147483647,20" })
    @DisplayName("[#752] should reject a page number above the highest supported page")
    void shouldRejectPageWhenAboveHighestSupported(int page, int pageSize) {
        // Arrange
        var request = request(page, pageSize);

        // Act + Assert
        assertThat(violations(request))
            .singleElement()
            .satisfies(violation -> {
                assertThat(violation.getPropertyPath().toString()).isEqualTo("page");
                assertThat(violation.getMessage()).isEqualTo("must be less than or equal to 21474837");
            });
    }

    /**
     * Verifies that page numbers below one keep their existing minimum constraint.
     *
     * Given: page numbers of 0 and -1.
     * Expect: exactly one violation on the page property.
     */
    @ParameterizedTest
    @ValueSource(ints = { 0, -1 })
    @Tag("requirement:QUERY-PAGINATION-BR-0001")
    @DisplayName("should keep reporting a page number below one on the page property")
    void shouldReportPagePropertyWhenBelowOne(int page) {
        // Arrange
        var request = request(page, 20);

        // Act + Assert
        assertThat(violations(request))
            .singleElement()
            .satisfies(violation -> assertThat(violation.getPropertyPath().toString()).isEqualTo("page"));
    }

    private static OffsetPageRequest request(int page, int pageSize) {
        var request = new OffsetPageRequest();
        request.setPage(page);
        request.setPageSize(pageSize);
        return request;
    }

    private static Set<ConstraintViolation<OffsetPageRequest>> violations(OffsetPageRequest request) {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            Validator validator = factory.getValidator();
            return validator.validate(request);
        }
    }
}
