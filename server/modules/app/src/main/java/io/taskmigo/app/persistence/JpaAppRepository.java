package io.taskmigo.app.persistence;

import io.taskmigo.app.application.AppRepository;
import io.taskmigo.app.application.api.AppInfo;
import io.taskmigo.app.application.api.AppPackage;
import io.taskmigo.app.application.api.AppPageInfo;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.querybinding.jpa.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.ObjectAuthorizationPredicateBinder;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

/// Stores apps through JPA and filters their codes with Object Authorization in SQL.
@Repository
public class JpaAppRepository implements AppRepository {

    private static final Sort APP_ORDER = Sort.by("appVersion.app.id", "position");

    private final AppJpaRepository apps;
    private final AppVersionJpaRepository versions;
    private final AppObjectJpaRepository objects;
    private final AppFileJpaRepository files;
    private final ObjectAuthorizationPredicateBinder<AppInfo, AppObjectEntity> listBinder;
    private final ObjectAuthorizationPredicateBinder<AppPageInfo, AppObjectEntity> pageBinder;

    JpaAppRepository(
        AppJpaRepository apps,
        AppVersionJpaRepository versions,
        AppObjectJpaRepository objects,
        AppFileJpaRepository files,
        ListAppsQuerySchema listSchema,
        ReadAppPageQuerySchema pageSchema
    ) {
        this.apps = apps;
        this.versions = versions;
        this.objects = objects;
        this.files = files;
        this.listBinder = new JpaObjectAuthorizationPredicateBinder<>(AppInfo.class, listSchema);
        this.pageBinder = new JpaObjectAuthorizationPredicateBinder<>(AppPageInfo.class, pageSchema);
    }

    @Override
    public List<VisibleCode> findVisible(ObjectAuthorizationPredicate<AppInfo> authorization) {
        return this.objects
            .findAll(active().and(this.listBinder.bind(authorization)), APP_ORDER)
            .stream()
            .map(object -> new VisibleCode(installed(object.appVersion), object.code))
            .toList();
    }

    @Override
    public boolean isVisible(UUID version, String code, ObjectAuthorizationPredicate<AppPageInfo> authorization) {
        Specification<AppObjectEntity> requested = (root, query, builder) ->
            builder.and(
                builder.equal(root.get(AppObjectEntity_.code), code),
                builder.equal(root.get(AppObjectEntity_.appVersion).get(AppVersionEntity_.id), version)
            );
        return this.objects.exists(requested.and(this.pageBinder.bind(authorization)));
    }

    private static Specification<AppObjectEntity> active() {
        return (root, query, builder) ->
            builder.isTrue(root.get(AppObjectEntity_.appVersion).get(AppVersionEntity_.active));
    }

    @Override
    public List<InstalledApp> findActive() {
        return this.versions.findAllByActiveTrue().stream().map(JpaAppRepository::installed).toList();
    }

    private static InstalledApp installed(AppVersionEntity version) {
        return new InstalledApp(version.id, version.manifest);
    }

    @Override
    public Map<UUID, Map<String, String>> findFiles(Set<UUID> versions, Set<String> paths) {
        return this.files
            .findAllByAppVersionIdInAndPathIn(versions, paths)
            .stream()
            .collect(
                Collectors.groupingBy(
                    file -> file.appVersion.id,
                    Collectors.toMap(file -> file.path, file -> file.content)
                )
            );
    }

    private static AppPackage content(AppVersionEntity version, List<AppFileEntity> files) {
        return new AppPackage(
            version.manifest,
            files.stream().collect(Collectors.toMap(file -> file.path, file -> file.content))
        );
    }

    @Override
    public List<BuiltInApp> findBuiltIn() {
        List<AppVersionEntity> installed = this.versions.findAllByActiveTrueAndAppBuiltInTrue();
        Map<UUID, List<AppFileEntity>> filesByVersion = this.files
            .findAllByAppVersionIn(installed)
            .stream()
            .collect(Collectors.groupingBy(file -> file.appVersion.id));
        return installed
            .stream()
            .map(version ->
                new BuiltInApp(
                    version.app.id,
                    version.version,
                    content(version, filesByVersion.getOrDefault(version.id, List.of()))
                )
            )
            .toList();
    }

    @Override
    public void replaceBuiltIn(AppManifest manifest, AppPackage content) {
        this.deleteVersions(manifest.id());
        AppEntity app = this.apps.save(new AppEntity(manifest.id(), true));
        AppVersionEntity version = this.versions.save(
            new AppVersionEntity(UUID.randomUUID(), app, manifest.version(), content.manifest(), true)
        );
        List<String> codes = manifest.codes();
        this.objects.saveAll(
            IntStream.range(0, codes.size())
                .mapToObj(index -> new AppObjectEntity(UUID.randomUUID(), version, codes.get(index), index))
                .toList()
        );
        this.files.saveAll(
            content
                .files()
                .entrySet()
                .stream()
                .map(file -> new AppFileEntity(UUID.randomUUID(), version, file.getKey(), file.getValue()))
                .toList()
        );
    }

    @Override
    public void delete(String id) {
        this.deleteVersions(id);
        this.apps.deleteById(id);
    }

    /// Deletes every version now, before new rows use the same version. The database deletes their codes with them.
    /// The files may already be loaded in this session, so they are deleted here too.
    private void deleteVersions(String appId) {
        List<AppVersionEntity> installed = this.versions.findAllByAppId(appId);
        this.files.deleteAllByAppVersionIn(installed);
        this.versions.deleteAll(installed);
        this.versions.flush();
    }
}
