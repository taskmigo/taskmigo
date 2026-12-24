package io.taskmigo.app.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.app.application.api.AppPackage;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifest.PageDeclaration;
import io.taskmigo.app.domain.AppManifestException;
import io.taskmigo.audit.application.record.AuditRecorder;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("requirement:INSTALLATION-FR-0007")
class DefaultAppProvisioningServiceTest {

    private static final AppPackage FIRST = new AppPackage("first", Map.of("pages/list.yaml", ""));
    private static final AppPackage SECOND = new AppPackage("second", Map.of("pages/list.yaml", ""));

    private final AppSourceReader reader = mock();
    private final AppRepository apps = mock();
    private final AuditRecorder audits = mock();
    private final DefaultAppProvisioningService service = new DefaultAppProvisioningService(
        this.reader,
        this.apps,
        this.audits
    );

    /**
     * Verifies that two apps can never share an id, a code or a path, because Statements and links would be ambiguous.
     *
     * Given: the app "first" with the page /list and the code "items", and a second app that claims one of them.
     * Expect: AppManifestException that names the clash, and neither the database nor the audit log is touched.
     */
    @ParameterizedTest
    @CsvSource({
        "first,  /other, other, id first",
        "second, /list,  other, path /list",
        "second, /other, items, code items",
    })
    @DisplayName("refuses manifests that claim the same id, path or code")
    void shouldRefuseManifestsWhenTwoAppsClash(String id, String path, String code, String clash) {
        // Arrange
        when(this.reader.manifest(any())).thenReturn(manifest("first", "/list", "items"), manifest(id, path, code));

        // Act + Assert
        assertThatThrownBy(() -> this.service.reconcile(List.of(FIRST, SECOND)))
            .isInstanceOf(AppManifestException.class)
            .hasMessageContaining(clash + " already belongs to app first");
        verifyNoInteractions(this.apps, this.audits);
    }

    /**
     * Verifies that a package has exactly the files that its manifest declares.
     *
     * Given: a manifest that declares pages/list.yaml, and a package that has another page file or an additional one.
     * Expect: AppManifestException that names the missing or unused file, and nothing is stored.
     */
    @ParameterizedTest
    @CsvSource({
        "pages/other.yaml, pages/other.yaml, file pages/list.yaml is missing",
        "pages/list.yaml,  pages/other.yaml, file pages/other.yaml is not used",
    })
    @DisplayName("refuses missing and unused files")
    void shouldRefusePackageWhenFilesDifferFromManifest(String file, String secondFile, String message) {
        // Arrange
        AppManifest manifest = AppManifest.of(
            1,
            "first",
            "1.0.0",
            "Name",
            List.of(),
            null,
            List.of(new PageDeclaration("list", "/list", "items", "pages/list.yaml", "List", null, null))
        );
        when(this.reader.manifest(any())).thenReturn(manifest);
        Map<String, String> files = new HashMap<>(Map.of(file, "layout: []"));
        files.put(secondFile, "layout: []");

        // Act + Assert
        assertThatThrownBy(() -> this.service.reconcile(List.of(new AppPackage("first", files))))
            .isInstanceOf(AppManifestException.class)
            .hasMessageContaining(message);
        verifyNoInteractions(this.apps, this.audits);
    }

    /**
     * Verifies that a manifest cannot refer to a text that the default language does not have.
     *
     * Given: a page with the title "$t(list.title)", and an English file without that text.
     * Expect: AppManifestException that names the page and the text, and nothing is stored.
     */
    @Test
    @DisplayName("refuses a title without a translation in the default language")
    void shouldRefuseManifestWhenTextIsMissing() {
        // Arrange
        AppManifest manifest = AppManifest.of(
            1,
            "first",
            "1.0.0",
            "Name",
            List.of(),
            new AppManifest.LocalesDeclaration("en", List.of("en")),
            List.of(new PageDeclaration("list", "/list", "items", "pages/list.yaml", "$t(list.title)", null, null))
        );
        when(this.reader.manifest(any())).thenReturn(manifest);
        when(this.reader.mapping(any())).thenReturn(Map.of("list", Map.of("description", "All items")));
        AppPackage content = new AppPackage("first", Map.of("pages/list.yaml", "", "locales/en.yaml", ""));

        // Act + Assert
        assertThatThrownBy(() -> this.service.reconcile(List.of(content)))
            .isInstanceOf(AppManifestException.class)
            .hasMessageContaining("first: page list: The text $t(list.title) does not exist");
        verifyNoInteractions(this.apps, this.audits);
    }

    private static AppManifest manifest(String id, String path, String code) {
        return AppManifest.of(
            1,
            id,
            "1.0.0",
            "Name",
            List.of(),
            null,
            List.of(new PageDeclaration("list", path, code, "pages/list.yaml", "List", null, null))
        );
    }
}
