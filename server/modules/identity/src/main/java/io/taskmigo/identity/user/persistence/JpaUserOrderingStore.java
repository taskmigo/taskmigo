package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.application.UserOrderingRepository;
import io.taskmigo.identity.user.application.api.UserOrdering;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Repository;

/// Persists default orders through JPA.
@Repository
class JpaUserOrderingStore implements UserOrderingRepository {

    private final JpaUserSettingsRepository settings;
    private final JpaUserSettingsStore store;

    JpaUserOrderingStore(JpaUserSettingsRepository settings, JpaUserSettingsStore store) {
        this.settings = settings;
        this.store = store;
    }

    @Override
    public Optional<UserOrdering> find(UUID userId) {
        return this.settings
            .findById(userId)
            .map(entity -> new UserOrdering(entity.commentOrder, entity.discussionOrder));
    }

    @Override
    public void change(UUID userId, @Nullable String comments, @Nullable String discussions) {
        this.store.change(userId, settings -> {
            if (comments != null) {
                settings.commentOrder = comments;
            }
            if (discussions != null) {
                settings.discussionOrder = discussions;
            }
        });
    }
}
