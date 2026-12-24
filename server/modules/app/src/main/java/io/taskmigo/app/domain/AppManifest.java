package io.taskmigo.app.domain;

import com.google.re2j.Pattern;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/// Describes an app and its pages. An instance always meets the manifest rules.
public final class AppManifest {

    private static final int SCHEMA_VERSION = 1;
    private static final Pattern ID = Pattern.compile("[a-z][a-z0-9-]{1,62}");
    private static final Pattern VERSION = Pattern.compile(
        "(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(-[0-9A-Za-z.-]+)?"
    );
    private static final Pattern PAGE_ID = Pattern.compile("[a-z][A-Za-z0-9]{0,62}");
    private static final Pattern CODE = Pattern.compile("[a-z][A-Za-z0-9]*([.-][A-Za-z0-9]+)*");
    private static final Pattern PATH = Pattern.compile("(/([a-z0-9-]+|\\{[a-z][A-Za-z0-9]*\\}))+");
    private static final int MAX_LENGTH = 200;

    private final String id;
    private final String version;
    private final String name;
    private final List<Page> pages;

    private AppManifest(String id, String version, String name, List<Page> pages) {
        this.id = id;
        this.version = version;
        this.name = name;
        this.pages = List.copyOf(pages);
    }

    /// Checks the declared values and applies defaults.
    ///
    /// @throws AppManifestException when a value breaks a manifest rule
    public static AppManifest of(
        @Nullable Integer schemaVersion,
        @Nullable String id,
        @Nullable String version,
        @Nullable String name,
        List<PageDeclaration> pages
    ) {
        String appId = matching(id, ID, "id");
        if (schemaVersion == null || schemaVersion != SCHEMA_VERSION) {
            throw invalid(appId, "schemaVersion must be " + SCHEMA_VERSION);
        }
        String appVersion = matching(version, VERSION, appId + ": version");
        if (name == null || name.isBlank() || name.length() > MAX_LENGTH) {
            throw invalid(appId, "name must have 1 to " + MAX_LENGTH + " characters");
        }
        if (pages.isEmpty()) {
            throw invalid(appId, "pages must not be empty");
        }
        return new AppManifest(appId, appVersion, name, checkPages(appId, pages));
    }

    private static List<Page> checkPages(String appId, List<PageDeclaration> declarations) {
        Set<String> ids = new HashSet<>();
        Set<String> paths = new HashSet<>();
        return declarations
            .stream()
            .map(declaration -> {
                String pageId = matching(declaration.id(), PAGE_ID, appId + ": page id");
                String place = appId + ": page " + pageId;
                String path = matching(declaration.path(), PATH, place + ": path");
                String code = declaration.code() == null ? appId + "." + pageId : declaration.code();
                matching(code, CODE, place + ": code");
                if (!ids.add(pageId)) {
                    throw new AppManifestException("App manifest " + place + " is declared twice");
                }
                if (!paths.add(path)) {
                    throw new AppManifestException("App manifest " + place + ": path " + path + " is already used");
                }
                return new Page(pageId, path, code);
            })
            .toList();
    }

    private static String matching(@Nullable String value, Pattern format, String place) {
        if (value == null || value.length() > MAX_LENGTH || !format.matcher(value).matches()) {
            throw new AppManifestException("App manifest " + place + " is missing or invalid: " + value);
        }
        return value;
    }

    private static AppManifestException invalid(String appId, String reason) {
        return new AppManifestException("App manifest " + appId + ": " + reason);
    }

    public String id() {
        return this.id;
    }

    public String version() {
        return this.version;
    }

    public String name() {
        return this.name;
    }

    public List<Page> pages() {
        return this.pages;
    }

    /// Returns the codes that Statements read as `object.code`, in page order. Several pages may share one code.
    public List<String> codes() {
        return this.pages.stream().map(Page::code).distinct().toList();
    }

    /// A page as written in the manifest, before any check.
    public record PageDeclaration(@Nullable String id, @Nullable String path, @Nullable String code) {}

    /// A page of an app. Parts of the path in braces are parameters.
    public record Page(String id, String path, String code) {}
}
