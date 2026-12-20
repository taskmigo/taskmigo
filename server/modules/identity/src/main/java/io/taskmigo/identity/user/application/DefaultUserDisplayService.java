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

    private final UserDisplayRepository displays;

    public DefaultUserDisplayService(UserDisplayRepository displays) {
        this.displays = displays;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDisplay find(UUID userId) {
        return this.displays.find(userId).orElseGet(() -> new UserDisplay(DEFAULT_THEME_COLOR));
    }

    @Override
    public void set(UUID userId, UserDisplay display) {
        if (!THEME_COLORS.contains(display.themeColor())) {
            throw new IllegalArgumentException("Unsupported theme color: " + display.themeColor());
        }
        this.displays.save(userId, display);
    }
}
