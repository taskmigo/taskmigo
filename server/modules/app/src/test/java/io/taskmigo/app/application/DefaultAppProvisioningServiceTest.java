package io.taskmigo.app.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifest.PageDeclaration;
import io.taskmigo.app.domain.AppManifestException;
import io.taskmigo.audit.application.record.AuditRecorder;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("requirement:INSTALLATION-FR-0007")
class DefaultAppProvisioningServiceTest {

    private final AppManifestReader reader = mock();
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
        when(this.reader.read(any())).thenReturn(manifest("first", "/list", "items"), manifest(id, path, code));

        // Act + Assert
        assertThatThrownBy(() -> this.service.reconcile(List.of("a", "b")))
            .isInstanceOf(AppManifestException.class)
            .hasMessageContaining(clash + " already belongs to app first");
        verifyNoInteractions(this.apps, this.audits);
    }

    private static AppManifest manifest(String id, String path, String code) {
        return AppManifest.of(1, id, "1.0.0", "Name", List.of(new PageDeclaration("list", path, code)));
    }
}
