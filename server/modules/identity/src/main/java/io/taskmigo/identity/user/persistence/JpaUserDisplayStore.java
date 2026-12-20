package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.application.UserDisplayRepository;
import io.taskmigo.identity.user.application.api.UserDisplay;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Persists display preferences through JPA.
@Repository
class JpaUserDisplayStore implements UserDisplayRepository {

    private final JpaUserDisplayRepository displays;

    JpaUserDisplayStore(JpaUserDisplayRepository displays) {
        this.displays = displays;
    }

    @Override
    public Optional<UserDisplay> find(UUID userId) {
        return this.displays
            .findById(userId)
            .map(entity -> new UserDisplay(entity.themeColor(), entity.pageWidth()));
    }

    @Override
    public void save(UUID userId, UserDisplay display) {
        UserDisplayEntity entity = this.displays
            .findById(userId)
            .orElseGet(() -> new UserDisplayEntity(userId, display.themeColor(), display.pageWidth()));
        entity.update(display.themeColor(), display.pageWidth());
        this.displays.save(entity);
    }
}
