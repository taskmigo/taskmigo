package io.taskmigo.app.persistence;

import io.taskmigo.app.application.AppRepository;
import io.taskmigo.app.application.api.AppInfo;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.querybinding.jpa.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.authorization.querybinding.jpa.ObjectAuthorizationPredicateBinder;
import java.util.List;
import java.util.UUID;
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
    private final ObjectAuthorizationPredicateBinder<AppInfo, AppObjectEntity> binder;

    JpaAppRepository(
        AppJpaRepository apps,
        AppVersionJpaRepository versions,
        AppObjectJpaRepository objects,
        ListAppsQuerySchema schema
    ) {
        this.apps = apps;
        this.versions = versions;
        this.objects = objects;
        this.binder = new JpaObjectAuthorizationPredicateBinder<>(AppInfo.class, schema);
    }

    @Override
    public List<AppInfo> listActive(ObjectAuthorizationPredicate<AppInfo> authorization) {
        Specification<AppObjectEntity> active = (root, query, builder) ->
            builder.isTrue(root.get(AppObjectEntity_.appVersion).get(AppVersionEntity_.active));
        return this.objects
            .findAll(active.and(this.binder.bind(authorization)), APP_ORDER)
            .stream()
            .map(object -> new AppInfo(object.code))
            .toList();
    }

    @Override
    public List<BuiltInApp> findBuiltIn() {
        return this.versions
            .findAllByActiveTrueAndAppBuiltInTrue()
            .stream()
            .map(version -> new BuiltInApp(version.app.id, version.version, version.manifest))
            .toList();
    }

    @Override
    public void replaceBuiltIn(AppManifest manifest, String source) {
        this.deleteVersions(manifest.id());
        AppEntity app = this.apps.save(new AppEntity(manifest.id(), true));
        AppVersionEntity version = this.versions.save(
            new AppVersionEntity(UUID.randomUUID(), app, manifest.version(), source, true)
        );
        List<String> codes = manifest.codes();
        this.objects.saveAll(
            IntStream.range(0, codes.size())
                .mapToObj(index -> new AppObjectEntity(UUID.randomUUID(), version, codes.get(index), index))
                .toList()
        );
    }

    @Override
    public void delete(String id) {
        this.deleteVersions(id);
        this.apps.deleteById(id);
    }

    /// Deletes every version now, before new rows use the same version. The database deletes their codes with them.
    private void deleteVersions(String appId) {
        this.versions.deleteAllByAppId(appId);
        this.versions.flush();
    }
}
