package io.taskmigo.foundation;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Named;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

/// Verifies the grapheme counter against the official Unicode conformance data.
@Tag("feature/general")
@Tag("feature/platform")
class GraphemeCountUnitTest {

    private record ConformanceCase(String text, int expected) {}

    /// One argument per data line of the official Unicode `GraphemeBreakTest.txt`, named by its line number and its
    /// `÷`/`×` code point sequence. The file lives in the repository-level `testing/unicode` directory and the build
    /// passes its path in; the client's `text.unit.test.ts` runs the same cases.
    static Stream<Arguments> conformanceCases() throws IOException {
        List<String> lines = readConformanceLines();
        assertThat(lines.getFirst()).isEqualTo("# GraphemeBreakTest-17.0.0.txt");

        List<Arguments> cases = new ArrayList<>();
        for (int index = 0; index < lines.size(); index++) {
            String body = lines.get(index).split("#", 2)[0].trim();
            if (body.isEmpty()) {
                continue;
            }
            StringBuilder text = new StringBuilder();
            int clusters = 0;
            boolean open = false;
            for (String token : body.split("\\s+")) {
                if (token.equals("\u00F7")) {
                    if (open) {
                        clusters++;
                    }
                    open = false;
                } else if (!token.equals("\u00D7")) {
                    text.appendCodePoint(Integer.parseInt(token, 16));
                    open = true;
                }
            }
            if (open) {
                clusters++;
            }
            cases.add(
                Arguments.of(
                    Named.of("line " + (index + 1) + ": " + body, new ConformanceCase(text.toString(), clusters))
                )
            );
        }
        assertThat(cases).hasSizeGreaterThan(700);
        return cases.stream();
    }

    @Tag("requirement:GENERAL-FR-0001")
    @DisplayName("[#560] agrees with the official Unicode 17.0.0 grapheme break test case")
    @Tag("testcase:GENERAL-TC-0001:2R8V3ZHd")
    @ParameterizedTest(name = "{0}")
    @MethodSource("conformanceCases")
    void shouldAgreeWithUnicodeGraphemeBreakTest(ConformanceCase conformanceCase) {
        assertThat(GraphemeCount.of(conformanceCase.text())).isEqualTo(conformanceCase.expected());
    }

    private static List<String> readConformanceLines() throws IOException {
        String location = Objects.requireNonNull(
            System.getProperty("taskmigo.unicode.graphemeBreakTest"),
            "taskmigo.unicode.graphemeBreakTest system property"
        );
        return Files.readAllLines(Path.of(location), StandardCharsets.UTF_8);
    }
}
