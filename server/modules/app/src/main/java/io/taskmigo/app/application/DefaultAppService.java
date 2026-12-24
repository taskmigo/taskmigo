package io.taskmigo.app.application;

import io.taskmigo.app.application.AppRepository.InstalledApp;
import io.taskmigo.app.application.AppRepository.VisibleCode;
import io.taskmigo.app.application.api.AppException;
import io.taskmigo.app.application.api.AppInfo;
import io.taskmigo.app.application.api.AppPageInfo;
import io.taskmigo.app.application.api.AppService;
import io.taskmigo.app.domain.AppManifest;
import io.taskmigo.app.domain.AppManifest.Navigation;
import io.taskmigo.app.domain.AppManifest.Page;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.transaction.annotation.Transactional;

/// Reads active apps through the app repository.
@Transactional(readOnly = true)
public class DefaultAppService implements AppService {

    private final AppRepository apps;
    private final AppSourceReader reader;

    public DefaultAppService(AppRepository apps, AppSourceReader reader) {
        this.apps = apps;
        this.reader = reader;
    }

    @Override
    public List<AppInfo> list(String locale, ObjectAuthorizationPredicate<AppInfo> authorization) {
        List<VisibleCode> visible = this.apps.findVisible(authorization);
        Map<UUID, AppManifest> manifests = new LinkedHashMap<>();
        visible.forEach(item ->
            manifests.computeIfAbsent(item.app().version(), version -> this.reader.manifest(item.app().manifest()))
        );
        Map<UUID, AppTexts> texts = this.texts(manifests, locale);
        return visible
            .stream()
            .map(item -> {
                UUID version = item.app().version();
                return new AppInfo(
                    item.code(),
                    links(
                        item.code(),
                        Objects.requireNonNull(manifests.get(version)),
                        Objects.requireNonNull(texts.get(version))
                    )
                );
            })
            .toList();
    }

    /// Reads the texts of several apps with one query.
    private Map<UUID, AppTexts> texts(Map<UUID, AppManifest> manifests, String locale) {
        Set<String> paths = new HashSet<>();
        manifests.values().forEach(manifest -> paths.addAll(AppTexts.files(manifest, locale)));
        Map<UUID, Map<String, String>> files = this.apps.findFiles(manifests.keySet(), paths);
        Map<UUID, AppTexts> texts = new LinkedHashMap<>();
        manifests.forEach((version, manifest) ->
            texts.put(version, AppTexts.read(manifest, locale, files.getOrDefault(version, Map.of()), this.reader))
        );
        return texts;
    }

    private static List<AppInfo.Link> links(String code, AppManifest manifest, AppTexts texts) {
        return manifest
            .pages()
            .stream()
            .filter(page -> page.code().equals(code))
            .flatMap(page -> {
                Navigation navigation = page.navigation();
                if (navigation == null) {
                    return Stream.empty();
                }
                return Stream.of(
                    new AppInfo.Link(
                        texts.resolve(page.title()),
                        navigation.description() == null ? null : texts.resolve(navigation.description()),
                        page.path(),
                        navigation.group(),
                        navigation.icon()
                    )
                );
            })
            .toList();
    }

    @Override
    public AppPageInfo page(String path, String locale, ObjectAuthorizationPredicate<AppPageInfo> authorization) {
        Match match = this.find(path);
        UUID version = match.app().version();
        Page page = match.page();
        if (!this.apps.isVisible(version, page.code(), authorization)) {
            throw notFound();
        }
        AppManifest manifest = match.manifest();
        List<String> needed = new ArrayList<>(AppTexts.files(manifest, locale));
        needed.add(page.file());
        Map<String, String> files = this.apps
            .findFiles(Set.of(version), Set.copyOf(needed))
            .getOrDefault(version, Map.of());
        AppTexts texts = AppTexts.read(manifest, locale, files, this.reader);
        return new AppPageInfo(
            manifest.id(),
            manifest.version(),
            page.id(),
            texts.resolve(page.title()),
            page
                .parents()
                .stream()
                .map(parent -> new AppPageInfo.Parent(texts.resolve(parent.title()), parent.path()))
                .toList(),
            manifest.pages().stream().collect(Collectors.toMap(Page::id, Page::path)),
            match.params(),
            manifest.operations(),
            this.reader.mapping(
                Objects.requireNonNull(files.get(page.file()), "An installed app has every file it declares")
            ),
            texts.messages()
        );
    }

    private Match find(String path) {
        return this.apps
            .findActive()
            .stream()
            .flatMap(app -> {
                AppManifest manifest = this.reader.manifest(app.manifest());
                return manifest
                    .pages()
                    .stream()
                    .flatMap(page ->
                        page
                            .match(path)
                            .stream()
                            .map(params -> new Match(app, manifest, page, params))
                    );
            })
            // "{" sorts after every character of a fixed path, so the page with the earliest fixed part comes first.
            .min(Comparator.comparing(match -> match.page().address()))
            .orElseThrow(DefaultAppService::notFound);
    }

    private static AppException notFound() {
        return new AppException("App page not found");
    }

    private record Match(InstalledApp app, AppManifest manifest, Page page, Map<String, String> params) {}
}
