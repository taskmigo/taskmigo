package io.taskmigo.app.application;

import io.taskmigo.app.application.AppRepository.BuiltInApp;
import io.taskmigo.app.application.api.AppProvisioningService;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifestException;
import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Reconciles built-in apps with the manifests of the product and audits every change.
@Transactional
public class DefaultAppProvisioningService implements AppProvisioningService {

    private static final String ENTITY_TYPE = "app";

    private final AppManifestReader reader;
    private final AppRepository apps;
    private final AuditRecorder audits;

    public DefaultAppProvisioningService(AppManifestReader reader, AppRepository apps, AuditRecorder audits) {
        this.reader = reader;
        this.apps = apps;
        this.audits = audits;
    }

    @Transactional(readOnly = true)
    @Override
    public void validate(List<String> manifests) {
        this.read(manifests);
    }

    @Override
    public void reconcile(List<String> manifests) {
        Map<AppManifest, String> desired = this.read(manifests);
        Map<String, BuiltInApp> installed = this.apps
            .findBuiltIn()
            .stream()
            .collect(Collectors.toMap(BuiltInApp::id, Function.identity()));

        desired.forEach((manifest, source) -> this.install(manifest, source, installed.remove(manifest.id())));
        installed.values().forEach(this::remove);
    }

    private void install(AppManifest manifest, String source, @Nullable BuiltInApp previous) {
        if (previous != null && previous.manifest().equals(source)) {
            return;
        }
        this.apps.replaceBuiltIn(manifest, source);
        this.audits.record(
            ENTITY_TYPE,
            manifest.id(),
            previous == null ? AuditOperation.CREATE : AuditOperation.UPDATE,
            () ->
                List.of(
                    AuditChange.visible("version", previous == null ? null : previous.version(), manifest.version()),
                    AuditChange.visible("manifest", previous == null ? null : previous.manifest(), source)
                )
        );
    }

    private void remove(BuiltInApp app) {
        this.apps.delete(app.id());
        this.audits.record(ENTITY_TYPE, app.id(), AuditOperation.DELETE, () ->
            List.of(AuditChange.visible("version", app.version(), null))
        );
    }

    /// Reads every manifest and refuses ids, codes and paths that two apps claim.
    private Map<AppManifest, String> read(List<String> sources) {
        Map<AppManifest, String> manifests = new LinkedHashMap<>();
        Map<String, String> owners = new HashMap<>();
        for (String source : sources) {
            AppManifest manifest = this.reader.read(source);
            claim(owners, "id " + manifest.id(), manifest);
            manifest.codes().forEach(code -> claim(owners, "code " + code, manifest));
            manifest.pages().forEach(page -> claim(owners, "path " + page.path(), manifest));
            manifests.put(manifest, source);
        }
        return manifests;
    }

    private static void claim(Map<String, String> owners, String claim, AppManifest manifest) {
        String owner = owners.putIfAbsent(claim, manifest.id());
        if (owner != null) {
            throw new AppManifestException(
                "App manifest " + manifest.id() + ": " + claim + " already belongs to app " + owner
            );
        }
    }
}
