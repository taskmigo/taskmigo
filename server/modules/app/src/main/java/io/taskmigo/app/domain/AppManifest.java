package io.taskmigo.app.domain;

import com.google.re2j.Pattern;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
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
    private static final Pattern PARAMETER = Pattern.compile("\\{[^}]*\\}");
    private static final Pattern FILE = Pattern.compile("pages/[a-z0-9-]+\\.yaml");
    private static final Pattern OPERATION = Pattern.compile("[a-z][A-Za-z]*\\.[a-z][A-Za-z]*");
    private static final Pattern NAME = Pattern.compile("[a-z][A-Za-z0-9-]*");
    private static final Pattern LOCALE = Pattern.compile("[a-z]{2}");
    private static final int MAX_LENGTH = 200;

    private final String id;
    private final String version;
    private final String name;
    private final List<String> operations;
    private final @Nullable Locales locales;
    private final List<Page> pages;

    private AppManifest(
        String id,
        String version,
        String name,
        List<String> operations,
        @Nullable Locales locales,
        List<Page> pages
    ) {
        this.id = id;
        this.version = version;
        this.name = name;
        this.operations = List.copyOf(operations);
        this.locales = locales;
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
        List<String> operations,
        @Nullable LocalesDeclaration locales,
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
        operations.forEach(operation -> matching(operation, OPERATION, appId + ": operation"));
        return new AppManifest(
            appId,
            appVersion,
            name,
            operations,
            locales == null ? null : checkLocales(appId, locales),
            checkPages(appId, pages)
        );
    }

    private static Locales checkLocales(String appId, LocalesDeclaration declaration) {
        String defaultLocale = matching(declaration.defaultLocale(), LOCALE, appId + ": default locale");
        List<String> supported = declaration.supported() == null ? List.of(defaultLocale) : declaration.supported();
        supported.forEach(locale -> matching(locale, LOCALE, appId + ": supported locale"));
        if (!supported.contains(defaultLocale)) {
            throw invalid(appId, "supported locales must contain the default locale " + defaultLocale);
        }
        return new Locales(defaultLocale, supported);
    }

    private static List<Page> checkPages(String appId, List<PageDeclaration> declarations) {
        Map<String, Page> pages = new HashMap<>();
        Set<String> addresses = new HashSet<>();
        List<Page> ordered = new ArrayList<>();
        for (PageDeclaration declaration : declarations) {
            Page page = checkPage(appId, declaration, pages);
            String place = appId + ": page " + page.id();
            if (pages.putIfAbsent(page.id(), page) != null) {
                throw invalid(place, "the id is declared twice");
            }
            if (!addresses.add(page.address())) {
                throw invalid(place, "path " + page.path() + " is already used");
            }
            ordered.add(page);
        }
        return ordered;
    }

    private static Page checkPage(String appId, PageDeclaration declaration, Map<String, Page> earlier) {
        String pageId = matching(declaration.id(), PAGE_ID, appId + ": page id");
        String place = appId + ": page " + pageId;
        String path = matching(declaration.path(), PATH, place + ": path");
        String code = declaration.code() == null ? appId + "." + pageId : declaration.code();
        matching(code, CODE, place + ": code");
        String file = matching(declaration.file(), FILE, place + ": file");
        String title = declaration.title();
        if (title == null || title.isBlank()) {
            throw invalid(place, "title is missing");
        }
        Page parent = declaration.parent() == null ? null : earlier.get(declaration.parent());
        if (declaration.parent() != null && (parent == null || parent.hasParameters())) {
            throw invalid(place, "parent " + declaration.parent() + " must be an earlier page without parameters");
        }
        return new Page(
            pageId,
            path,
            code,
            file,
            title,
            parent,
            checkNavigation(place, path, declaration.navigation())
        );
    }

    private static @Nullable Navigation checkNavigation(
        String place,
        String path,
        @Nullable NavigationDeclaration declaration
    ) {
        if (declaration == null) {
            return null;
        }
        if (path.contains("{")) {
            throw invalid(place, "a page with parameters cannot be in the navigation");
        }
        return new Navigation(
            matching(declaration.group(), NAME, place + ": navigation group"),
            matching(declaration.icon(), NAME, place + ": navigation icon"),
            declaration.description()
        );
    }

    private static String matching(@Nullable String value, Pattern format, String place) {
        if (value == null || value.length() > MAX_LENGTH || !format.matcher(value).matches()) {
            throw new AppManifestException("App manifest " + place + " is missing or invalid: " + value);
        }
        return value;
    }

    private static AppManifestException invalid(String place, String reason) {
        return new AppManifestException("App manifest " + place + ": " + reason);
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

    /// Returns the operations that pages of the app may call.
    public List<String> operations() {
        return this.operations;
    }

    /// Returns the languages of the app, or `null` when it has no texts of its own.
    public @Nullable Locales locales() {
        return this.locales;
    }

    public List<Page> pages() {
        return this.pages;
    }

    /// Returns the codes that Statements read as `object.code`, in page order. Several pages may share one code.
    public List<String> codes() {
        return this.pages.stream().map(Page::code).distinct().toList();
    }

    /// Returns the paths of all files that the package must have next to the manifest.
    public Set<String> files() {
        Set<String> files = new HashSet<>();
        for (Page page : this.pages) {
            files.add(page.file());
        }
        if (this.locales != null) {
            this.locales.supported().stream().map(Locales::file).forEach(files::add);
        }
        return files;
    }

    /// A page as written in the manifest, before any check.
    public record PageDeclaration(
        @Nullable String id,
        @Nullable String path,
        @Nullable String code,
        @Nullable String file,
        @Nullable String title,
        @Nullable String parent,
        @Nullable NavigationDeclaration navigation
    ) {}

    /// The place of a page in the navigation as written in the manifest, before any check.
    public record NavigationDeclaration(@Nullable String group, @Nullable String icon, @Nullable String description) {}

    /// The languages as written in the manifest, before any check.
    public record LocalesDeclaration(@Nullable String defaultLocale, @Nullable List<String> supported) {}

    /// The languages of an app. Every language has one file with texts.
    public record Locales(String defaultLocale, List<String> supported) {
        public Locales {
            supported = List.copyOf(supported);
        }

        /// Returns the path of the file with the texts of a language.
        public static String file(String locale) {
            return "locales/" + locale + ".yaml";
        }

        public String defaultFile() {
            return file(this.defaultLocale);
        }
    }

    /// A page of an app. Parts of the path in braces are parameters.
    ///
    /// @param parent the page that leads to this one, or `null`
    /// @param navigation the place in the navigation, or `null` when only links of other pages lead here
    public record Page(
        String id,
        String path,
        String code,
        String file,
        String title,
        @Nullable Page parent,
        @Nullable Navigation navigation
    ) {
        /// Returns the path without the names of its parameters. Two pages with the same address cannot be told apart.
        public String address() {
            return PARAMETER.matcher(this.path).replaceAll("{}");
        }

        boolean hasParameters() {
            return this.path.contains("{");
        }

        /// Returns the parameters that a requested path has for this page, or nothing when the path is of another page.
        public Optional<Map<String, String>> match(String requested) {
            String[] names = this.path.split("/", -1);
            String[] values = requested.split("/", -1);
            if (names.length != values.length) {
                return Optional.empty();
            }
            Map<String, String> parameters = new HashMap<>();
            for (int index = 0; index < names.length; index++) {
                String name = names[index];
                if (name.startsWith("{") && !values[index].isEmpty()) {
                    parameters.put(name.substring(1, name.length() - 1), values[index]);
                } else if (!name.equals(values[index])) {
                    return Optional.empty();
                }
            }
            return Optional.of(parameters);
        }

        /// Returns the pages that lead to this one, the first one first.
        public List<Page> parents() {
            List<Page> parents = new ArrayList<>();
            for (Page page = this.parent; page != null; page = page.parent()) {
                parents.addFirst(page);
            }
            return parents;
        }

        /// Returns the texts of the page that the manifest holds.
        public List<String> texts() {
            List<String> texts = new ArrayList<>(List.of(this.title));
            if (this.navigation != null && this.navigation.description() != null) {
                texts.add(this.navigation.description());
            }
            return texts;
        }
    }

    /// The place of a page in the navigation. The web application knows the groups and icons.
    ///
    /// @param description what the user can do there, or `null` when the group shows none
    public record Navigation(String group, String icon, @Nullable String description) {}
}
