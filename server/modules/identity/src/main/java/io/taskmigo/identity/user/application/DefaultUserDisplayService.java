package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.application.api.UserDisplay;
import io.taskmigo.identity.user.application.api.UserDisplayService;
import java.util.Set;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Validates and stores a User's display preferences.
@Transactional
public class DefaultUserDisplayService implements UserDisplayService {

    private static final Set<String> THEME_COLORS = Set.of("indigo", "blue");
    private static final Set<String> PAGE_WIDTHS = Set.of("container", "fluid");

    private final UserDisplayRepository displays;

    public DefaultUserDisplayService(UserDisplayRepository displays) {
        this.displays = displays;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDisplay find(UUID userId) {
        return this.displays.find(userId).orElseGet(() -> new UserDisplay(DEFAULT_THEME_COLOR, DEFAULT_PAGE_WIDTH));
    }

    @Override
    public void set(UUID userId, UserDisplay display) {
        if (!THEME_COLORS.contains(display.themeColor())) {
            throw new IllegalArgumentException("Unsupported theme color: " + display.themeColor());
        }
        if (!PAGE_WIDTHS.contains(display.pageWidth())) {
            throw new IllegalArgumentException("Unsupported page width: " + display.pageWidth());
        }
        this.displays.save(userId, display);
    }
}
