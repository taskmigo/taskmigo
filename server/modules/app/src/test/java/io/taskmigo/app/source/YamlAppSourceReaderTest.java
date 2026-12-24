package io.taskmigo.app.source;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifestException;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("requirement:INSTALLATION-FR-0007")
class YamlAppSourceReaderTest {

    private static final String MANIFEST = """
    schemaVersion: 1
    id: directory
    version: 1.2.0
    name: Directory
    operations: [users.list]
    locales:
      default: en
      supported: [en, vi]
    pages:
      - id: people
        path: /directory
        title: $t(people.title)
        file: pages/people.yaml
        navigation:
          group: team
          icon: users
          description: $t(people.description)
      - id: person
        path: "/directory/{personId}"
        code: directory.people
        title: Person
        file: pages/person.yaml
        parent: people
    """;

    private final YamlAppSourceReader reader = new YamlAppSourceReader();

    /**
     * Verifies that a manifest is read and that a page without a code gets one from its app and id.
     *
     * Given: an app with two pages, where the second page reuses the code of the first.
     * Expect: both pages keep their order and paths, and the app has the single code "directory.people".
     * The files are the pages and one file for each language.
     */
    @Test
    @DisplayName("reads pages in order and derives a missing code")
    void shouldReadPagesWhenManifestIsValid() {
        // Act
        AppManifest manifest = this.reader.manifest(MANIFEST);

        // Assert
        assertThat(manifest.id()).isEqualTo("directory");
        assertThat(manifest.version()).isEqualTo("1.2.0");
        AppManifest.Page people = new AppManifest.Page(
            "people",
            "/directory",
            "directory.people",
            "pages/people.yaml",
            "$t(people.title)",
            null,
            new AppManifest.Navigation("team", "users", "$t(people.description)")
        );
        AppManifest.Page person = new AppManifest.Page(
            "person",
            "/directory/{personId}",
            "directory.people",
            "pages/person.yaml",
            "Person",
            people,
            null
        );
        assertThat(manifest.pages()).containsExactly(people, person);
        assertThat(person.parents()).containsExactly(people);
        assertThat(manifest.codes()).containsExactly("directory.people");
        assertThat(manifest.operations()).containsExactly("users.list");
        assertThat(manifest.files()).containsExactlyInAnyOrder(
            "pages/people.yaml",
            "pages/person.yaml",
            "locales/en.yaml",
            "locales/vi.yaml"
        );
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
        - id: person              | - id: people               | page people: the id is declared twice
        /directory/{personId}     | /directory                 | page person: path /directory is already used
        /directory/{personId}     | directory                  | page person: path is missing or invalid
        /directory/{personId}     | https://example.com        | page person: path is missing or invalid
        code: directory.people    | code: a b                  | page person: code is missing or invalid
        parent: people            | parent: person             | parent person must be an earlier page
        path: /directory          | path: "/{id}"              | a page with parameters cannot be in the navigation
        group: team               | group: ""                  | page people: navigation group is missing or invalid
        pages/people.yaml         | ../people.yaml             | page people: file is missing or invalid
        title: $t(people.title)   | title: ""                  | page people: title is missing
        [users.list]              | [users]                    | directory: operation is missing or invalid: users
        default: en               | default: ja                | must contain the default locale ja
        default: en               | default: en-US             | default locale is missing or invalid: en-US
        """
    )
    @DisplayName("refuses a manifest with a mistake and names the place")
    void shouldRefuseManifestWhenValueIsInvalid(String valid, String invalid, String message) {
        // Act + Assert
        assertThatThrownBy(() -> this.reader.manifest(MANIFEST.replace(valid, invalid)))
            .isInstanceOf(AppManifestException.class)
            .hasMessageContaining(message);
    }

    /**
     * Verifies which requested paths belong to a page and which parameters they carry.
     *
     * Given: the page "/directory/{personId}" of the valid manifest.
     * Expect: only a path with one more part than "/directory" matches, and that part is the value of "personId".
     */
    @Test
    @DisplayName("matches a requested path and reads its parameters")
    void shouldMatchPathWhenPartsFit() {
        // Arrange
        AppManifest.Page person = this.reader.manifest(MANIFEST).pages().getLast();

        // Act + Assert
        assertThat(person.match("/directory/42")).contains(Map.of("personId", "42"));
        assertThat(person.match("/directory/")).isEmpty();
        assertThat(person.match("/directory")).isEmpty();
        assertThat(person.match("/directory/42/edit")).isEmpty();
        assertThat(person.match("/other/42")).isEmpty();
    }

    /**
     * Verifies that a file without any key is refused instead of being read as nothing.
     *
     * Given: an empty file, a file with only a document start, and a file with a list.
     * Expect: AppManifestException that says what the file must have.
     */
    @ParameterizedTest(name = "\"{0}\"")
    @ValueSource(strings = { "", "---", "- people" })
    @DisplayName("refuses a file without keys")
    void shouldRefuseFileWhenItHasNoKeys(String source) {
        // Act and assert
        assertThatThrownBy(() -> this.reader.mapping(source))
            .isInstanceOf(AppManifestException.class)
            .hasMessage("The file must have keys and values");
    }
}
