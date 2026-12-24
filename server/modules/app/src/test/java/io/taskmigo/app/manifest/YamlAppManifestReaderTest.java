package io.taskmigo.app.manifest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifestException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("requirement:INSTALLATION-FR-0007")
class YamlAppManifestReaderTest {

    private static final String MANIFEST = """
    schemaVersion: 1
    id: directory
    version: 1.2.0
    name: Directory
    pages:
      - id: people
        path: /directory
      - id: person
        path: "/directory/{personId}"
        code: directory.people
    """;

    private final YamlAppManifestReader reader = new YamlAppManifestReader();

    /**
     * Verifies that a manifest is read and that a page without a code gets one from its app and id.
     *
     * Given: an app with two pages, where the second page reuses the code of the first.
     * Expect: both pages keep their order and paths, and the app has the single code "directory.people".
     */
    @Test
    @DisplayName("reads pages in order and derives a missing code")
    void shouldReadPagesWhenManifestIsValid() {
        // Act
        AppManifest manifest = this.reader.read(MANIFEST);

        // Assert
        assertThat(manifest.id()).isEqualTo("directory");
        assertThat(manifest.version()).isEqualTo("1.2.0");
        assertThat(manifest.pages()).containsExactly(
            new AppManifest.Page("people", "/directory", "directory.people"),
            new AppManifest.Page("person", "/directory/{personId}", "directory.people")
        );
        assertThat(manifest.codes()).containsExactly("directory.people");
    }

    /**
     * Verifies that a manifest with a mistake is refused with a message that leads to the mistake.
     *
     * Given: the valid manifest with one part replaced, for example the version "1.2.0" by "1.2".
     * Expect: AppManifestException whose message contains the place of the mistake.
     */
    @ParameterizedTest(name = "{1} -> {2}")
    @CsvSource(
        delimiter = '|',
        textBlock = """
        schemaVersion: 1          | schemaVersion: 2           | schemaVersion must be 1
        id: directory             | id: Directory              | id is missing or invalid: Directory
        version: 1.2.0            | version: 1.2               | directory: version is missing or invalid: 1.2
        name: Directory           | name: ""                   | directory: name must have
        name: Directory           | title: Directory           | title
        name: Directory           | id: other                  | Duplicate
        - id: person              | - id: people               | directory: page people is declared twice
        /directory/{personId}     | /directory                 | page person: path /directory is already used
        /directory/{personId}     | directory                  | page person: path is missing or invalid
        /directory/{personId}     | https://example.com        | page person: path is missing or invalid
        code: directory.people    | code: a b                  | page person: code is missing or invalid
        """
    )
    @DisplayName("refuses a manifest with a mistake and names the place")
    void shouldRefuseManifestWhenValueIsInvalid(String valid, String invalid, String message) {
        // Act + Assert
        assertThatThrownBy(() -> this.reader.read(MANIFEST.replace(valid, invalid)))
            .isInstanceOf(AppManifestException.class)
            .hasMessageContaining(message);
    }
}
