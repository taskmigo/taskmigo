package io.taskmigo.app.application;

import io.taskmigo.app.application.AppRepository.BuiltInApp;
import io.taskmigo.app.application.api.AppPackage;
import io.taskmigo.app.application.api.AppProvisioningService;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifestException;
import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Reconciles built-in apps with the manifests of the product and audits every change.
@Transactional
public class DefaultAppProvisioningService implements AppProvisioningService {

    private static final String ENTITY_TYPE = "app";

    private final AppSourceReader reader;
    private final AppRepository apps;
    private final AuditRecorder audits;

    public DefaultAppProvisioningService(AppSourceReader reader, AppRepository apps, AuditRecorder audits) {
        this.reader = reader;
        this.apps = apps;
        this.audits = audits;
    }

    @Transactional(readOnly = true)
    @Override
    public void validate(List<AppPackage> packages) {
        this.read(packages);
    }

    @Override
    public void reconcile(List<AppPackage> packages) {
        Map<AppManifest, AppPackage> desired = this.read(packages);
        Map<String, BuiltInApp> installed = this.apps
            .findBuiltIn()
            .stream()
            .collect(Collectors.toMap(BuiltInApp::id, Function.identity()));

        desired.forEach((manifest, content) -> this.install(manifest, content, installed.remove(manifest.id())));
        installed.values().forEach(this::remove);
    }

    private void install(AppManifest manifest, AppPackage content, @Nullable BuiltInApp previous) {
        if (previous != null && previous.content().equals(content)) {
            return;
        }
        this.apps.replaceBuiltIn(manifest, content);
        this.audits.record(
            ENTITY_TYPE,
            manifest.id(),
            previous == null ? AuditOperation.CREATE : AuditOperation.UPDATE,
            () -> changes(manifest, content, previous)
        );
    }

    /// Lists the version and every file that changed.
    private static List<AuditChange> changes(AppManifest manifest, AppPackage content, @Nullable BuiltInApp previous) {
        Map<String, String> before = previous == null ? Map.of() : files(previous.content());
        Map<String, String> after = files(content);
        List<AuditChange> changes = new ArrayList<>();
        changes.add(AuditChange.visible("version", previous == null ? null : previous.version(), manifest.version()));
        TreeSet<String> paths = new TreeSet<>(before.keySet());
        paths.addAll(after.keySet());
        for (String path : paths) {
            if (!Objects.equals(before.get(path), after.get(path))) {
                changes.add(AuditChange.visible(path, before.get(path), after.get(path)));
            }
        }
        return changes;
    }

    private static Map<String, String> files(AppPackage content) {
        Map<String, String> files = new HashMap<>(content.files());
        files.put("manifest.yaml", content.manifest());
        return files;
    }

    private void remove(BuiltInApp app) {
        this.apps.delete(app.id());
        this.audits.record(ENTITY_TYPE, app.id(), AuditOperation.DELETE, () ->
            List.of(AuditChange.visible("version", app.version(), null))
        );
    }

    /// Checks every package and refuses ids, codes and paths that two apps claim.
    private Map<AppManifest, AppPackage> read(List<AppPackage> packages) {
        Map<AppManifest, AppPackage> manifests = new LinkedHashMap<>();
        Map<String, String> owners = new HashMap<>();
        for (AppPackage content : packages) {
            AppManifest manifest = this.reader.manifest(content.manifest());
            this.checkFiles(manifest, content);
            claim(owners, "id " + manifest.id(), manifest);
            manifest.codes().forEach(code -> claim(owners, "code " + code, manifest));
            manifest.pages().forEach(page -> claim(owners, "path " + page.address(), manifest));
            manifests.put(manifest, content);
        }
        return manifests;
    }

    /// Refuses missing, unused and unreadable files.
    private void checkFiles(AppManifest manifest, AppPackage content) {
        Set<String> declared = manifest.files();
        for (String path : declared) {
            String source = content.files().get(path);
            if (source == null) {
                throw new AppManifestException("App manifest " + manifest.id() + ": file " + path + " is missing");
            }
            try {
                this.reader.mapping(source);
            } catch (AppManifestException exception) {
                throw new AppManifestException(
                    "App " + manifest.id() + ": " + path + ": " + exception.getMessage(),
                    exception
                );
            }
        }
        this.checkTexts(manifest, content);
        for (String path : content.files().keySet()) {
            if (!declared.contains(path)) {
                throw new AppManifestException("App manifest " + manifest.id() + ": file " + path + " is not used");
            }
        }
    }

    /// Refuses a manifest text without a translation in the default language.
    private void checkTexts(AppManifest manifest, AppPackage content) {
        AppManifest.Locales locales = manifest.locales();
        AppTexts texts = AppTexts.read(
            manifest,
            locales == null ? "" : locales.defaultLocale(),
            content.files(),
            this.reader
        );
        for (AppManifest.Page page : manifest.pages()) {
            try {
                page.texts().forEach(texts::resolve);
            } catch (AppManifestException exception) {
                throw new AppManifestException(
                    "App manifest " + manifest.id() + ": page " + page.id() + ": " + exception.getMessage(),
                    exception
                );
            }
        }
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
